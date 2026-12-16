import { MongoMemoryReplSet } from "mongodb-memory-server";
import assert from "node:assert/strict";
import request from "supertest";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { wallet } from "../packages/shared/index.ts";
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
try {
  process.env.MONGO_URI = mongo.getUri();
  process.env.JWT_SECRET = randomUUID();
  const { app, register } = await import("../apps/server/api.ts");
  const api = request(app);
  async function account(name: string, teacher = false) {
    const b = { name, email: name + "@example.org", password: randomUUID() };
    if (teacher) await register(b, true);
    else await api.post("/api/v1/register").send(b).expect(200);
    const { body } = await api.post("/api/v1/login").send(b).expect(200);
    return {
      id: body.id,
      post: (path: string, data = {}, status = 200) =>
        api
          .post("/api/v1/rooms" + path)
          .set("Authorization", "Bearer " + body.token)
          .send(data)
          .expect(status),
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
  for (let run = 0; run < 2; run++) {
    await t.post("", { name: "Science " + run });
    const room = (await t.rooms()).find(
      (r: { name: string }) => r.name === "Science " + run,
    );
    const path = "/" + room.id + "/",
      read = async () =>
        (await t.rooms()).find((r: { id: string }) => r.id === room.id);
    await students[0].post(path + "reward", { title: "Fake", cost: 1 }, 400);
    for (const s of students) {
      await s.post("/" + room.code + "/join");
      await t.post(path + "approveStudent", { id: s.id });
    }
    await t.post(path + "lesson", { title: "Reading", body: "Read this" });
    await students[0].post(path + "complete", {
      id: (await read()).lessons[0].id,
    });
    await t.post(path + "activity", { title: "Write" });
    const task = (await read()).tasks[0].id;
    await students[0].post(path + "turnIn", { id: task, text: "Answer" });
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
    assert.equal(wallet(await read(), s.id).reserved, 1);
    await t.post(path + "approve", { id: (await read()).claims[0].id });
    const c = (await read()).claims[0];
    await t.post(path + "consume", { ...c, record: "Applied" });
    await t.post(path + "consume", { ...c, record: "Again" }, 400);
    assert.equal(wallet(await read(), s.id).available, 0);
    console.log("API cycle passed", run + 1);
  }
  await mongoose.disconnect();
  await mongo.servers[0].stop({ doCleanup: false });
  await mongo.servers[0].start(true);
  await mongoose.connect(mongo.getUri());
  assert.equal((await t.rooms()).length, 2);
  console.log("Database restart passed");
} finally {
  await mongoose.disconnect();
  await mongo.stop();
}
