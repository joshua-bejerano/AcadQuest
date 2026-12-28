import { createServer } from "node:http";
import { io } from "socket.io-client";
import { once } from "node:events";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import sharp from "sharp";
import { captureMail } from "./mail.ts";

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
try {
  process.env.MONGO_URI = mongo.getUri();
  process.env.JWT_SECRET = randomUUID();
  const mail = captureMail();
  const { app, register, attachMessaging } =
    await import("../apps/server/api.ts");
  const api = request(app);
  const db = mongoose.connection.db!;
  const details = {
    birthday: "2000-02-29",
    gender: "Non-binary",
    address: "Test street",
    contactNumber: "+63 912 345 6789",
  };
  const path = "/api/v1/";
  const signup = {
    name: "Learner",
    password: randomUUID(),
    email: "learner@example.org",
  };
  await api.get(path + "users").expect(401);
  for (const invalid of [
    { birthday: "2025-02-29" },
    { birthday: "3000-01-01" },
    { gender: "invalid" },
    { contactNumber: "123abc" },
    { address: "a".repeat(301) },
  ])
    await api
      .post(path + "register")
      .send({ ...signup, ...invalid })
      .expect(400);
  await api
    .post(path + "register")
    .send({ ...signup, ...details, teacher: true })
    .expect(200);
  const phoneLogin = {
    mobile: true,
    phone: "(63) 912-345-6789",
    password: signup.password,
  };
  const byPhone = (body = phoneLogin) => api.post(path + "login").send(body);
  const denied = (await byPhone().expect(401)).body;
  await api
    .post(path + "verify-email")
    .send({ token: mail.link(signup.email).hash.slice(1) })
    .expect(200);
  async function login(name: string, teacher = false) {
    const data =
      name === signup.name
        ? signup
        : { name, password: randomUUID(), email: name + "@example.org" };
    if (data !== signup) await register(data, teacher);
    const { body } = await api
      .post(path + "login")
      .send(data)
      .expect(200);
    const auth = "Bearer " + body.token;
    return {
      token: body.token,
      id: body.id as string,
      get: (url: string) => api.get(path + url).set("Authorization", auth),
      post: (url: string, payload: object) =>
        api
          .post(path + url)
          .set("Authorization", auth)
          .send(payload),
      upload: (file: Buffer) =>
        api
          .post(path + "settings/photo")
          .set("Authorization", auth)
          .attach("file", file, "image.jpg"),
    };
  }
  const learner = await login(signup.name);
  const mobile = (await byPhone().expect(200)).body;
  assert.equal(mobile.id, learner.id);
  assert.equal(mobile.teacher, false);
  assert.ok(mobile.refresh);
  assert.deepEqual(
    (await byPhone({ ...phoneLogin, password: randomUUID() }).expect(401)).body,
    denied,
  );
  await byPhone({ ...phoneLogin, phone: ".*" }).expect(400);
  const instructor = await login("Instructor", true);
  const stranger = await login("Other");
  const members = db.collection("users");
  await members.updateOne(
    { id: stranger.id },
    { $set: { contactNumber: "639123456789" } },
  );
  assert.deepEqual((await byPhone().expect(401)).body, denied);
  await members.updateOne(
    { id: stranger.id },
    { $unset: { contactNumber: "" } },
  );
  assert.equal(
    (await learner.get("settings")).body.contactNumber,
    details.contactNumber,
  );
  assert.equal((await instructor.get("settings")).body.birthday, undefined);
  await learner
    .post("settings", {
      version: 0,
      name: "Alex",
      bio: "I love geometry",
      teacher: true,
      photo: "fake",
    })
    .expect(200);
  await learner.post("settings", { version: 0, name: "Stale" }).expect(400);
  await learner
    .post("settings", { version: 1, name: "Alex", contactNumber: "oops" })
    .expect(400);
  const search = await instructor.get("users?q=alex&role=Students").expect(200);
  assert.equal(search.body.items.length, 1);
  assert.equal(
    (await instructor.get("users?q=alex&role=Instructors")).body.items.length,
    0,
  );
  assert.equal((await instructor.get("users?q=.*")).body.items.length, 0);
  const profile = "users/" + learner.id;
  const publicData = (await instructor.get(profile)).body;
  assert.equal(publicData.bio, "I love geometry");
  assert.equal(publicData.canMessage, true);
  for (const value of [search.body.items[0], publicData]) {
    assert.equal(value.teacher, false);
    for (const field of [
      ...Object.keys(details),
      "email",
      "password",
      "pushTokens",
      "verification",
      "photo",
    ])
      assert(!Object.hasOwn(value, field));
  }
  const { body: room } = await instructor
    .post("rooms", { name: "Geometry" })
    .expect(200);
  const toTeacher = "messages/" + instructor.id;
  const toStudent = "messages/" + learner.id;
  const msg = () => ({ id: randomUUID(), text: "Testing" });
  await learner.get(toStudent).expect(400);
  await Promise.all([
    learner.post("conversations/" + instructor.id, {}).expect(200),
    instructor.post("conversations/" + learner.id, {}).expect(200),
  ]);
  assert.equal(await db.collection("conversations").countDocuments(), 1);
  assert.equal(
    (await stranger.get("profiles/" + publicData.profileKey)).body.name,
    "Alex",
  );
  await learner.post("preferences", { teacher: true }).expect(400);
  await learner
    .post("preferences", { discoverable: false, email: true, gender: true })
    .expect(200);
  assert.equal((await instructor.get("users?q=alex")).body.items.length, 0);
  const partial = (await instructor.get(profile)).body;
  assert.equal(partial.email, signup.email);
  assert.equal(partial.gender, details.gender);
  assert.equal(partial.birthday, undefined);
  assert.equal((await learner.get(profile)).body.birthday, details.birthday);
  await learner
    .post("preferences", { discoverable: true, email: false, gender: false })
    .expect(200);
  await learner.post("rooms/" + room.code + "/join", {}).expect(200);
  await instructor.get(toStudent).expect(200);
  assert.equal((await learner.get("users?contacts=1")).body.items.length, 2);
  await instructor
    .post("rooms/" + room.id + "/approveStudent", { id: learner.id })
    .expect(200);
  await learner.post("rooms/" + room.id + "/deleteClass", {}).expect(400);
  assert.deepEqual((await instructor.get(profile)).body.classes, ["Geometry"]);
  assert.equal(
    (await learner.get("users?contacts=1")).body.items[0].id,
    instructor.id,
  );
  assert.equal((await instructor.get(profile)).body.canMessage, true);
  await learner.upload(Buffer.from("garbage")).expect(400);
  const makeImage = (background: string) =>
    sharp({ create: { width: 48, height: 32, channels: 3, background } })
      .png()
      .toBuffer();
  const first = (await learner.upload(await makeImage("blue")).expect(200)).body
    .photo;
  const photo = (await learner.upload(await makeImage("green")).expect(200))
    .body.photo;
  assert.notEqual(first, photo);
  assert.equal(
    await db.collection("materials").countDocuments({ id: first }),
    0,
  );
  assert.equal((await instructor.get("rooms")).body[0].members[0].photo, photo);
  const { body: image } = await instructor.get("photos/" + photo).expect(200);
  const meta = await sharp(
    Buffer.from(image.uri.split(",")[1], "base64"),
  ).metadata();
  assert.equal(meta.width, 512);
  assert.equal(meta.height, 512);
  assert.equal(meta.format, "jpeg");
  await learner.post("settings/photo", { removeFile: true }).expect(200);
  await instructor.get("photos/" + photo).expect(400);
  assert.equal(
    await db.collection("materials").countDocuments({ id: photo }),
    0,
  );
  await learner.post(toTeacher, { ...msg(), text: "  " }).expect(400);
  await learner
    .post(toTeacher, { ...msg(), text: "s".repeat(4001) })
    .expect(400);
  const pending = await instructor.get("conversations").expect(200);
  const wake = instructor
    .get("conversations?since=" + pending.body.revision)
    .expect(200)
    .then((r) => r.body);
  const input = msg();
  await Promise.all([
    learner.post(toTeacher, input).expect(200),
    instructor.post(toStudent, msg()).expect(200),
  ]);
  assert.ok(await wake);
  await learner.post(toTeacher, input).expect(200);
  assert.equal(await db.collection("conversations").countDocuments(), 1);
  assert.equal(await db.collection("messages").countDocuments(), 2);
  const inbox = (await instructor.get("conversations")).body.items;
  assert.equal(inbox[0].unread, 1);
  assert.equal(inbox[0].peer.name, "Alex");
  assert.equal(inbox[0].peer.address, undefined);
  assert.deepEqual((await stranger.get(toStudent)).body.items, []);
  assert.deepEqual((await stranger.get(toTeacher)).body.items, []);
  await stranger.post(toTeacher + "/read", { sequence: 1 }).expect(400);
  await instructor.post(toStudent + "/read", { sequence: 3 }).expect(400);
  await instructor.post(toStudent + "/read", { sequence: 2 }).expect(200);
  assert.equal((await instructor.get("conversations")).body.items[0].unread, 0);
  assert.equal((await learner.get(toTeacher)).body.readThrough, 2);
  for (let i = 0; i < 30; i++)
    await (
      i % 2 ? instructor.post(toStudent, msg()) : learner.post(toTeacher, msg())
    ).expect(200);
  const latest = (await learner.get(toTeacher)).body;
  assert.equal(latest.items.length, 30);
  assert.equal(latest.more, true);
  assert.equal(latest.items[0].sequence, 32);
  const earlier = (
    await learner.get(toTeacher + "?before=" + latest.items.at(-1).sequence)
  ).body;
  assert.deepEqual(
    earlier.items.map((x: { sequence: number }) => x.sequence),
    [2, 1],
  );
  assert(!earlier.more);
  await learner.post(toTeacher + "/read", { sequence: 30 }).expect(200);
  assert.equal((await learner.get("conversations")).body.items[0].unread, 1);
  for (let i = 0; i < 14; i++)
    await instructor.post(toStudent, msg()).expect(200);
  await instructor.post(toStudent, msg()).expect(429);
  await instructor.post("rooms/" + room.id + "/deleteClass", {}).expect(200);
  await learner.get(toTeacher).expect(200);
  assert.equal((await learner.get("conversations")).body.items.length, 1);
  await instructor
    .post("preferences", { readReceipts: false, online: true })
    .expect(200);
  assert.equal((await learner.get(toTeacher)).body.readThrough, 0);
  const server = createServer(app);
  const sockets = attachMessaging(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const connect = (token: string) =>
    io("http://127.0.0.1:" + address.port, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
    });
  function event(socket: ReturnType<typeof connect>, name: string) {
    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("Timed out waiting for " + name)),
        5000,
      );
      socket.once(name, (value: unknown) => {
        clearTimeout(timer);
        resolve(value);
      });
    });
  }
  const a = connect(learner.token),
    b = connect(instructor.token),
    other = connect(stranger.token),
    bad = connect("bad");
  try {
    await Promise.all([
      event(a, "connect"),
      event(b, "connect"),
      event(other, "connect"),
      event(bad, "connect_error"),
    ]);
    const join = (socket: typeof a, peer: string) =>
      socket.timeout(4000).emitWithAck("join", { peer });
    assert((await join(other, learner.id)).error);
    assert((await join(a, instructor.id)).ok && (await join(b, learner.id)).ok);
    assert.equal((await learner.get(toTeacher)).body.peer.online, true);
    const typing = event(b, "typing");
    a.emit("typing", { peer: instructor.id });
    assert.equal(await typing, learner.id);
    const secondDevice = connect(learner.token);
    await event(secondDevice, "connect");
    const sync = event(secondDevice, "sync");
    const message = msg();
    const sent = await a
      .timeout(4000)
      .emitWithAck("message", { peer: instructor.id, message });
    assert.equal(sent.message.text, message.text);
    await sync;
    secondDevice.disconnect();
    assert.deepEqual(
      (await learner.post(toTeacher, message)).body,
      sent.message,
    );
    await instructor
      .post("delivered", [
        { peer: learner.id, sequence: sent.message.sequence },
      ])
      .expect(200);
    assert.equal(
      (await learner.get(toTeacher)).body.deliveredThrough,
      sent.message.sequence,
    );
    await instructor
      .post(toStudent + "/read", { sequence: sent.message.sequence })
      .expect(200);
    assert.equal((await learner.get(toTeacher)).body.readThrough, 0);
    await learner
      .post("users/" + instructor.id + "/block", { block: true })
      .expect(200);
    await learner.get(toTeacher).expect(400);
    await instructor.get(toStudent).expect(400);
    assert((await join(a, instructor.id)).error);
    assert.deepEqual((await learner.get("conversations")).body.items, []);
    await learner
      .post("users/" + instructor.id + "/block", { block: false })
      .expect(200);
  } finally {
    for (const socket of [a, b, other, bad]) socket.disconnect();
    await sockets.close();
  }
  const admin = await login("Admin", true),
    second = await login("AdminTwo", true),
    teacher2 = await login("TeacherTwo", true);
  await db
    .collection("users")
    .updateMany(
      { id: { $in: [admin.id, second.id] } },
      { $set: { admin: true } },
    );
  assert.equal(
    (await learner.get("users?role=Administrators")).body.items.length,
    2,
  );
  assert.deepEqual((await admin.get(toTeacher)).body.items, []);
  await admin
    .post("settings/details", {
      version: 0,
      name: "Admin",
      institution: "Academy",
    })
    .expect(200);
  await admin
    .post("settings/details", { version: 1, name: "Rename" })
    .expect(400);
  for (const [from, to] of [
    [learner, stranger],
    [teacher2, instructor],
    [admin, second],
    [admin, teacher2],
    [learner, admin],
  ]) {
    const out = (await from.post("messages/" + to.id, msg()).expect(200)).body;
    assert.deepEqual((await to.get("messages/" + from.id)).body.items, [out]);
  }
  await admin
    .post("users/" + teacher2.id + "/report", { reason: "Spam" })
    .expect(200);
  assert.equal(await db.collection("reports").countDocuments(), 1);
  const { processPushJobs, reminders } = await import("../apps/server/push.ts");
  const original = globalThis.fetch;
  const pushes: {
    title: string;
    body: string;
    badge: number;
    data: { url: string; userId: string };
  }[] = [];
  const queue = db.collection("pushJobs");
  let transient = false;
  try {
    globalThis.fetch = async (url, options) => {
      if (String(url).endsWith("/getReceipts")) {
        const { ids } = JSON.parse(String(options?.body));
        return Response.json({
          data: Object.fromEntries(
            ids.map((id: string) => [
              id,
              id === "ticket-1"
                ? { status: "error", details: { error: "DeviceNotRegistered" } }
                : { status: "ok" },
            ]),
          ),
        });
      }
      if (transient) return new Response("", { status: 429 });
      if (String(url) !== "https://exp.host/--/api/v2/push/send")
        throw Error("Unexpected request");
      const sent = JSON.parse(String(options?.body));
      return Response.json({
        data: sent.map((m: (typeof pushes)[number]) => ({
          status: "ok",
          id: "ticket-" + pushes.push(m),
        })),
      });
    };
    await learner
      .post("push/register", { token: "ExpoPushToken[test]" })
      .expect(200);
    await stranger.post(toStudent, msg()).expect(200);
    await processPushJobs();
    assert.equal(pushes[0].body, "Open Cogni to read your message.");
    await learner.post("preferences", { previews: true }).expect(200);
    await stranger.post(toStudent, msg()).expect(200);
    await processPushJobs();
    assert.equal(pushes[1].body, "Testing");
    await learner
      .post("preferences", { messageNotifications: false })
      .expect(200);
    await stranger.post(toStudent, msg()).expect(200);
    await processPushJobs();
    assert.equal(pushes.length, 2);
    assert.equal(pushes[0].data.url, "/conversation?id=" + stranger.id);
    assert.equal(pushes[0].data.userId, learner.id);
    assert(pushes[0].badge > 0);
    await queue.updateMany({}, { $set: { runAt: new Date(0) } });
    await processPushJobs();
    assert.equal(await queue.countDocuments(), 0);
    const sessions = db.collection("sessions");
    assert.equal(
      await sessions.countDocuments({ pushToken: "ExpoPushToken[test]" }),
      0,
    );
    const installation = randomUUID();
    const secondDevice = await login(signup.name);
    await secondDevice
      .post("push/register", { installation, token: "ExpoPushToken[old]" })
      .expect(200);
    await secondDevice
      .post("push/register", { installation, token: "ExpoPushToken[new]" })
      .expect(200);
    await learner
      .post("push/register", {
        installation: randomUUID(),
        token: "ExpoPushToken[phone]",
      })
      .expect(200);
    assert.equal(
      await sessions.countDocuments({
        user: learner.id,
        pushToken: { $exists: true },
      }),
      2,
    );
    assert.equal(
      await sessions.countDocuments({ pushToken: "ExpoPushToken[old]" }),
      0,
    );
    const course = (
      await instructor.post("rooms", { name: "Algebra" }).expect(200)
    ).body;
    const route = "rooms/" + course.id + "/";
    await learner.post("rooms/" + course.code + "/join", {}).expect(200);
    await instructor
      .post(route + "approveStudent", { id: learner.id })
      .expect(200);
    await instructor
      .post(route + "activity", { title: "Draft", draft: true })
      .expect(200);
    assert.equal(await queue.countDocuments(), 0);
    await instructor
      .post(route + "activity", {
        title: "Homework",
        due: Date.now() + 1800000,
      })
      .expect(200);
    transient = true;
    await processPushJobs();
    assert.equal(await queue.countDocuments({ tries: 1 }), 2);
    transient = false;
    await queue.updateMany({}, { $set: { runAt: new Date(0) } });
    await Promise.all([processPushJobs(), processPushJobs()]);
    assert.equal(pushes.length, 4);
    const activity = pushes[2].data.url;
    assert(activity.startsWith("/activity?roomId=" + course.id + "&item="));
    const id = activity.split("&item=")[1];
    await reminders();
    await reminders();
    await processPushJobs();
    assert.equal(pushes.length, 6);
    assert.equal(pushes[4].data.url, activity);
    await secondDevice.post("logout", {}).expect(200);
    await learner.post(route + "turnIn", { id, text: "Answers" }).expect(200);
    await instructor
      .post(route + "grade", {
        id,
        student: learner.id,
        grade: 90,
        feedback: "Good",
      })
      .expect(200);
    await processPushJobs();
    assert.equal(pushes.length, 7);
    assert.equal(pushes[6].title, "Grade updated");
    await instructor
      .post(route + "reward", { title: "Extra credit", cost: 1 })
      .expect(200);
    await learner
      .post("preferences", { classNotifications: false })
      .expect(200);
    await processPushJobs();
    assert.equal(pushes.length, 7);
    await stranger
      .post("push/register", { installation, token: "ExpoPushToken[phone]" })
      .expect(200);
    assert.equal(
      await sessions.countDocuments({
        user: learner.id,
        pushToken: { $exists: true },
      }),
      0,
    );
    await stranger
      .post("push/unregister", { token: "ExpoPushToken[phone]" })
      .expect(200);
    await instructor.post(route + "deleteClass", {}).expect(200);
  } finally {
    globalThis.fetch = original;
  }
  const { deleteAccount } = await import("../apps/server/accountDeletion.ts");
  const account = await db
    .collection<{ id: string; teacher: boolean; password: string }>("users")
    .findOne({ id: learner.id });
  await deleteAccount({ account: account! });
  assert.equal(await db.collection("messages").countDocuments(), 3);
  assert.equal(await db.collection("conversations").countDocuments(), 3);
  console.log(
    "Directory privacy, settings, photos, access, live messages, paging, receipts, throttling and cleanup passed",
  );
} finally {
  await mongoose.disconnect();
  await mongo.stop();
}
