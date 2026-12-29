import sharp from "sharp";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { captureMail } from "./mail.ts";
import { parseLink } from "../packages/shared/emailLinks.ts";
import { redirectSystemPath } from "../apps/mobile/src/app/+native-intent.ts";
import { snapshot } from "../apps/mobile/src/linkInbox.ts";
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const mail = captureMail();
const origin = "https://cogni-learning.online";
Object.assign(process.env, {
  JWT_SECRET: randomUUID(),
  MONGO_URI: db.getUri(),
  APP_URL: origin,
  WEB_ORIGIN: origin,
  EXPO_PUBLIC_APP_URL: origin,
});
try {
  const { app } = await import("../apps/server/api.ts");
  const api = request(app);
  const email = "learner@example.org",
    password = randomUUID();
  const users = mongoose.connection.db!.collection("users");
  const post = (path: string, data: object) =>
    api.post("/api/v1/" + path).send(data);
  const read = (to = email) => {
    const url = mail.link(to);
    assert.equal(url.origin, origin);
    return parseLink(url.pathname, url.hash)!;
  };
  await post("register", { email, password, name: "Learner" }).expect(200);
  const verify = read();
  await post("login", { email, password }).expect(403);
  await post("auth/inspect", verify).expect(200);
  await post("login", { ...verify, mobile: true }).expect(200);
  await post("login", verify).expect(400);
  const send = (purpose: string, address = email) =>
    post("auth/request", { purpose, email: address }).expect(202);
  mail.fail(true);
  await post("auth/request",{purpose:"login",email}).expect(503);
  assert.equal((await users.findOne({email}))?.links?.login,undefined);
  mail.fail(false);
  const missing = await send("login", "unknown@example.org");
  assert.deepEqual((await send("login")).body, missing.body);
  const first = read();
  assert.equal(first.purpose, "login");
  await send("login");
  assert.deepEqual(read(), first);
  assert(!JSON.stringify(await users.findOne({ email })).includes(first.token));
  await users.updateOne(
    { email },
    {
      $set: {
        "links.login.expires": new Date(0),
        "links.login.resendAt": new Date(0),
      },
    },
  );
  await post("login", first).expect(400);
  await send("login");
  const link = read();
  assert.notEqual(first.token, link.token);
  for (const initial of [true, false]) {
    assert.equal(
      redirectSystemPath({ path: mail.link(email).href, initial }),
      "/confirm-link",
    );
    assert.equal(snapshot()?.hash, mail.link(email).hash);
    const encoded="/verify-email/#"+encodeURIComponent(mail.link(email).hash);
    assert.equal(redirectSystemPath({path:encoded,initial}),"/confirm-link");
    assert.deepEqual(parseLink(snapshot()!.path,snapshot()!.hash),link);
    assert.equal(redirectSystemPath({path:"https://invalid.example"+encoded,initial}),"/");
  }
  await post("login", first).expect(400);
  await users.updateOne({email},{$unset:{"links.login.site":""}});
  await post("auth/inspect",link).expect(400);
  await post("login",link).expect(400);
  await users.updateOne({email},{$set:{"links.login.site":origin}});
  await post("auth/confirm", { ...link, purpose: "email" }).expect(400);
  await post("auth/inspect", link).expect(200);
  const pair = await Promise.all([
    post("login", { ...link, mobile: true }),
    post("login", { ...link, mobile: true }),
  ]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 400]);
  const session = pair.find((r) => r.status === 200)!.body;
  assert(session.refresh && !session.teacher);
  await send("reset");
  const reset = read(),
    next = randomUUID();
  await post("auth/confirm", { ...reset, password: next }).expect(200);
  await post("auth/confirm", { ...reset, password: next }).expect(400);
  await post("refresh", { refresh: session.refresh, mobile: true }).expect(401);
  await post("login", { email, password }).expect(401);
  const account = await post("login", { email, password: next }).expect(200);
  const teacher = {
    name: "Teacher",
    email: "teacher@example.org",
    password: randomUUID(),
  };
  const { register } = await import("../apps/server/api.ts");
  await register(teacher, true);
  const instructor = (await post("login", teacher).expect(200)).body;
  const bearer = { Authorization: "Bearer " + instructor.token };
  const room = (
    await post("rooms", { name: "Science" }).set(bearer).expect(200)
  ).body;
  const png = await sharp({
    create: { width: 20, height: 20, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  await api
    .post("/api/v1/rooms/" + room.id + "/reward")
    .set(bearer)
    .field("payload", JSON.stringify({ title: "School notebook", cost: 10 }))
    .attach("file", png, "notebook.png")
    .expect(200);
  const reward = (await api.get("/api/v1/rooms").set(bearer)).body[0]
    .rewards[0];
  assert(reward.file);
  const image = "/api/v1/reward-images/" + reward.file;
  await api.get(image).auth(account.body.token, { type: "bearer" }).expect(400);
  await api.get(image).set(bearer).expect(200);
  await post("rooms/" + room.code + "/join", {})
    .auth(account.body.token, { type: "bearer" })
    .expect(200);
  await post("rooms/" + room.id + "/approveStudent", { id: account.body.id })
    .set(bearer)
    .expect(200);
  await api.get(image).auth(account.body.token, { type: "bearer" }).expect(200);
  await post("rooms/" + room.id + "/retireReward", { id: reward.id })
    .set(bearer)
    .expect(200);
  await api.get(image).set(bearer).expect(400);
  assert.equal(
    await mongoose.connection
      .db!.collection("materials")
      .countDocuments({ id: reward.file }),
    0,
  );
  const newAddress = "new@example.org";
  await post("account/change-email", { password: next, email: newAddress })
    .auth(account.body.token, { type: "bearer" })
    .expect(202);
  assert(
    mail.messages.some(
      (m) => m.to === email && m.subject.includes("email change requested"),
    ),
  );
  await post("auth/confirm", read(newAddress)).expect(200);
  await post("login", { email, password: next }).expect(401);
  await post("login", { email: newAddress, password: next }).expect(200);
  await post("account/delete-by-email", {
    email: newAddress,
    password: next,
    confirm: true,
  }).expect(202);
  const deletion = read(newAddress);
  await post("account/confirm-deletion", deletion).expect(400);
  assert(await users.findOne({ email: newAddress }));
  await post("account/confirm-deletion", { ...deletion, confirm: true }).expect(
    200,
  );
  await post("account/confirm-deletion", { ...deletion, confirm: true }).expect(
    400,
  );
  console.log(
    "Link sign-in, app intents, expiry, cooldown, concurrent consumption, recovery, email change and deletion passed",
  );
} finally {
  await mongoose.disconnect();
  await db.stop();
}
