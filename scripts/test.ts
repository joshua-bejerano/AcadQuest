import {captureMail} from "./mail.ts";
import {
  credentialIssue,
  fieldIssue,
} from "../packages/shared/recordFields.ts";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import assert from "node:assert/strict";
import request from "supertest";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { wallet } from "../packages/shared/index.ts";
assert.ok(credentialIssue("email", "name@"));
assert.ok(credentialIssue("password", "é".repeat(37)));
assert.equal(credentialIssue("password", "é".repeat(36)), "");
for (const [key, invalid, valid] of [
  ["name", "  ", "Algebra"],
  ["cost", "0", "1"],
  ["cost", "2.5", "100000"],
  ["grade", "101", "0"],
  ["grade", " ", "100"],
  ["due", "2027-02-29T12:00", "2028-02-29T12:00"],
  ["semester", "x".repeat(31), ""],
  ["feedback", " ", "Excellent"],
]) {
  assert.ok(fieldIssue(key, invalid));
  assert.equal(fieldIssue(key, valid), "");
}
const mail=captureMail();
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
try {
  process.env.MONGO_URI = mongo.getUri();
  process.env.JWT_SECRET = randomUUID();
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
  const { app, register, initializeAdmin } =
    await import("../apps/server/api.ts");
  const api = request(app);
  async function account(name: string, teacher = false) {
    const b = { name, email: name + "@example.org", password: randomUUID() };
    if (teacher) await register(b, true);
    else {
      await api.post("/api/v1/register").send(b).expect(200);
      const verify = await api.post("/api/v1/verify-email").send({token:mail.link(b.email).hash.slice(1)}).expect(200);
      assert.equal(verify.body.status,"verified");
    }
    const { body } = await api
      .post("/api/v1/login")
      .send({ ...b, mobile: !teacher })
      .expect(200);
    return {
      renew: (token:string)=>{body.token=token},
      id: body.id,
      password: b.password,
      refresh: body.refresh,
      token: body.token,
      post: (path: string, data = {}, status = 200) =>
        api
          .post("/api/v1/rooms" + path)
          .set("Authorization", "Bearer " + body.token)
          .send(data)
          .expect(status),
      file: (path: string, data: object, bytes: Buffer, filename: string) => {
        const upload = api
          .post("/api/v1/rooms" + path)
          .set("Authorization", "Bearer " + body.token);
        return upload
          .field("payload", JSON.stringify(data))
          .attach("file", bytes, filename);
      },
      rooms: async () =>
        (
          await api
            .get("/api/v1/rooms")
            .set("Authorization", "Bearer " + body.token)
            .expect(200)
        ).body,
    };
  }
  const t = await account("teacher", true),
    students = await Promise.all(
      Array.from({ length: 10 }, (_, i) => account("student" + i)),
    );
  // A reserved login must never elevate an existing student.
  process.env.ADMIN_EMAIL = "student0@example.org";
  await assert.rejects(initializeAdmin, /Check ADMIN_EMAIL/);
  const password = randomUUID();
  process.env.ADMIN_PASSWORD = password;
  await assert.rejects(initializeAdmin, /email availability/);
  const users = mongoose.connection.db!.collection("users");
  assert(!(await users.findOne({ id: students[0].id }))?.teacher);
  const email = randomUUID() + "@example.org";
  process.env.ADMIN_EMAIL = email.toUpperCase();
  await Promise.all([initializeAdmin(), initializeAdmin()]);
  const admin = await users.findOne({ admin: true });
  assert(admin?.teacher && admin.email === email);
  assert(admin.password !== password && admin.password.startsWith("$2"));
  await initializeAdmin();
  assert.equal(await users.countDocuments({ admin: true }), 1);
  await api
    .post("/api/v1/register")
    .send({ email, password, name: "Duplicate" })
    .expect(200,{pending:true,retryAfter:60});
  const login = await api
    .post("/api/v1/login")
    .send({ email, password, mobile: true })
    .expect(200);
  const refreshed = await api
    .post("/api/v1/refresh")
    .send({ refresh: login.body.refresh, mobile: true })
    .expect(200);
  const headers = { Authorization: "Bearer " + refreshed.body.token };
  const workspace = await api.get("/api/v1/workspace").set(headers).expect(200);
  assert(
    login.body.admin && refreshed.body.teacher && workspace.body.profile.admin,
  );
  for (const response of [login, refreshed, workspace]) {
    for (const secret of [email, password, admin.password])
      assert(!response.text.includes(secret));
  }
  await api.get("/api/v1/analytics/dashboard").set(headers).expect(200);
  for (const [path, body] of Object.entries({
    settings: {
      name: "Changed",
      version: 0,
      admin: false,
      teacher: false,
      active: false,
    },
    password: { currentPassword: password, newPassword: randomUUID() },
    appearance: { appearance: "dark" },
    navigation: { compact: true },
  }))
    await api
      .post("/api/v1/" + path)
      .set(headers)
      .send(body)
      .expect(403);
  await api
    .delete("/api/v1/users/" + admin.id)
    .set(headers)
    .expect(404);
  assert(
    JSON.stringify(await users.findOne({ _id: admin._id })) ===
      JSON.stringify(admin),
  );
  console.log(
    "Protected administrator initialization, access and immutability passed",
  );

  const securityAccount = students[0],
    securityHeaders = {
      Authorization: "Bearer " + securityAccount.token,
    },
    updatedPassword = "Cogni-" + randomUUID();
  await api
    .post("/api/v1/password")
    .set(securityHeaders)
    .send({
      currentPassword: "incorrect password",
      newPassword: updatedPassword,
    })
    .expect(400);
  await api
    .post("/api/v1/password")
    .set(securityHeaders)
    .send({
      currentPassword: securityAccount.password,
      newPassword: "short",
    })
    .expect(400);
  await api
    .post("/api/v1/appearance")
    .set(securityHeaders)
    .send({ appearance: "dark" })
    .expect(200);
  const secondarySession = await api
    .post("/api/v1/login")
    .send({
      email: "student0@example.org",
      password: securityAccount.password,
      mobile: true,
    })
    .expect(200);
  assert.equal(secondarySession.body.appearance, "dark");
  await api
    .post("/api/v1/password")
    .set(securityHeaders)
    .send({
      currentPassword: securityAccount.password,
      newPassword: updatedPassword,
    })
    .expect(202);
  await api.post("/api/v1/auth/confirm").send({purpose:"password",token:mail.link("student0@example.org").hash.split(".")[1]}).expect(200);
  const passwordNotice = mail.messages.find(
    (message) => message.subject === "Your Cogni password has been changed",
  );
  assert(passwordNotice?.text.includes("was changed on"));
  assert(!passwordNotice?.text.includes(updatedPassword));
  await api
    .get("/api/v1/rooms")
    .set(securityHeaders)
    .expect(401);
  await api
    .get("/api/v1/rooms")
    .set("Authorization", "Bearer " + secondarySession.body.token)
    .expect(401);
  await api
    .post("/api/v1/login")
    .send({
      email: "student0@example.org",
      password: securityAccount.password,
      mobile: true,
    })
    .expect(401);
  const renewed=await api
    .post("/api/v1/login")
    .send({
      email: "student0@example.org",
      password: updatedPassword,
      mobile: true,
    })
    .expect(200);
  securityAccount.renew(renewed.body.token);
  securityAccount.token=renewed.body.token;securityAccount.refresh=renewed.body.refresh;
  for (let run = 0; run < 2; run++) {
    await t.post("", { name: "Science " + run });
    const room = (await t.rooms()).find(
      (r: { name: string }) => r.name === "Science " + run,
    );
    const path = "/" + room.id + "/",
      read = async () =>
        (await t.rooms()).find((r: { id: string }) => r.id === room.id);
    await students[0].post(path + "reward", { title: "Fake", cost: 1 }, 400);
    await t.post(path + "reward", { title: "Bad cost", cost: true }, 400);
    await t.post(
      path + "activity",
      { title: "Invalid date", due: Number.MAX_SAFE_INTEGER },
      400,
    );
    for (const s of students) {
      await s.post("/" + room.code + "/join");
      assert.match(
        (await s.post("/" + room.code + "/join", {}, 400)).body.error,
        /awaiting approval/,
      );
      await t.post(path + "approveStudent", { id: s.id });
    }
    const pdf = Buffer.from("%PDF-1.7\n%%EOF");
    await t.post(path + "lesson", { title: "Reading", body: "Read this" }, 400);
    await t.file(path + "lesson", { title: "Reading", body: "Read this" }, pdf, "reading.pdf").expect(200);
    await students[0].post(path + "complete", {
      id: (await read()).lessons[0].id,
    });
    await t.post(path + "activity", { title: "Write" });
    const task = (await read()).tasks[0].id;
    await students[0].post(path + "turnIn", { id: task, text: "Answer" });
    await students[0].post(
      path + "updateActivity",
      { id: task, title: "Changed" },
      400,
    );
    await t.post(path + "updateActivity", {
      id: task,
      title: "Write a reflection",
      term: "Final",
    });
    assert.equal((await read()).tasks[0].title, "Write a reflection");
    await t.post(
      path + "grade",
      { id: task, student: students[0].id, grade: " ", feedback: "Example" },
      400,
    );
    await t.post(path + "grade", {
      id: task,
      student: students[0].id,
      grade: 88,
      feedback: "Good",
    });
    assert.equal((await read()).tasks[0].work[0].grade, 88);
    await t.post(path + "quiz", {
      title: "Numbers",
      pass: 50,
      seconds: 120,
      minutes: 10,
      questions: [{ prompt: "One?", choices: ["1", "2"], key: 0 }],
    });
    const id = (await read()).quizzes[0].id;
    for (const [i, s] of students.entries()) {
      await s.post(path + "start", { id });
      await s.post(path + "answer", {
        id,
        version: 0,
        question: 0,
        choice: i < 3 ? 0 : 1,
      });
      await s.post(
        path + "answer",
        { id, version: 0, question: 0, choice: 1 },
        400,
      );
      await s.post(path + "submit", { id, version: 1 });
    }
    await t.post(path + "close", { id });
    await t.post(path + "finalize", { id });
    await t.post(path + "finalize", { id }, 400);
    assert.equal((await read()).ledger.length, 3);
    await t.post(path + "reward", { title: "Extension", cost: 1 });
    const reward = (await read()).rewards[0],
      s = students[0];
    await s.post(path + "request", { id: reward.id });
    await s.post(path + "request", { id: reward.id }, 400);
    await s.post(
      path + "updateReward",
      { id: reward.id, title: "Free", cost: 1 },
      400,
    );
    await t.post(
      path + "updateReward",
      { id: reward.id, title: "Longer extension", cost: 0 },
      400,
    );
    await t.post(path + "updateReward", {
      id: reward.id,
      title: "Longer extension",
      cost: 2,
    });
    assert.equal((await read()).rewards[0].cost, 2);
    assert.equal((await read()).claims[0].cost, 1);
    assert.equal(wallet(await read(), s.id).reserved, 1);
    await t.post(path + "approve", { id: (await read()).claims[0].id });
    const c = (await read()).claims[0];
    await t.post(path + "consume", { ...c, record: "Applied" });
    await t.post(path + "consume", { ...c, record: "Again" }, 400);
    assert.equal(wallet(await read(), s.id).available, 0);
    console.log("API cycle passed", run + 1);
  }
  const savedStudentRooms = await students[0].rooms();
  await mongoose.disconnect();
  await mongo.servers[0].stop({ doCleanup: false });
  await mongo.servers[0].start(true);
  await mongoose.connect(mongo.getUri());
  assert.equal((await t.rooms()).length, 2);
  const { body: restored } = await api
    .post("/api/v1/refresh")
    .send({ mobile: true, refresh: students[0].refresh })
    .expect(200);
  assert.equal(restored.id, students[0].id);
  assert.ok(restored.refresh && restored.refresh !== students[0].refresh);
  const result = await api
    .get("/api/v1/rooms")
    .set("Authorization", "Bearer " + restored.token)
    .expect(200);
  assert.deepEqual(result.body, savedStudentRooms);
  console.log("Database restart and mobile session restoration passed");
} finally {
  await mongoose.disconnect();
  await mongo.stop();
}
