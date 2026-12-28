import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { deleteAccount } from "../apps/server/accountDeletion.ts";
import { captureMail } from "./mail.ts";

const dbServer = await MongoMemoryReplSet.create({
  instanceOpts: [{ launchTimeout: 60000 }],
  replSet: { count: 1 },
});
try {
  const mail = captureMail();
  const admin = { email: "admin@example.org", password: randomUUID() };
  const student = { email: "student@example.org", password: randomUUID() };
  const instructor = { email: "teacher@example.org", password: randomUUID() };
  Object.assign(process.env, {
    MONGO_URI: dbServer.getUri(),
    JWT_SECRET: randomUUID(),
    ADMIN_EMAIL: admin.email,
    ADMIN_PASSWORD: admin.password,
    REVIEW_STUDENT_EMAIL: student.email,
    REVIEW_STUDENT_PASSWORD: student.password,
    REVIEW_INSTRUCTOR_EMAIL: instructor.email,
    REVIEW_INSTRUCTOR_PASSWORD: instructor.password,
  });
  const { app, register } = await import("../apps/server/api.ts");
  const { provisionReviewAccounts } = await import("../apps/server/review.ts");
  await provisionReviewAccounts();
  await assert.rejects(provisionReviewAccounts());
  const api = request(app),
    db = mongoose.connection.db!;
  const login = (credentials: object) =>
    api.post("/api/v1/login").send({ ...credentials, mobile: true });
  const learner = (await login(student).expect(200)).body;
  const teacher = (await login(instructor).expect(200)).body;
  const roster = (token: string) =>
    api.get("/api/v1/rooms").auth(token, { type: "bearer" });
  const rooms = (await roster(learner.token).expect(200)).body;
  assert.equal(rooms.length, 1);
  assert.equal(rooms[0].quizzes[0].questions.length, 0);
  const endpoint = "/api/v1/account/delete-by-email";
  await api
    .post(endpoint)
    .send({ ...admin, confirm: true })
    .expect(403);
  await api.post(endpoint).send(student).expect(400);
  const remove = (password: string) =>
    api
      .post("/api/v1/account/delete")
      .auth(learner.token, { type: "bearer" })
      .send({ password, confirm: true, id: teacher.id });
  await remove(randomUUID()).expect(400);
  await db.collection("materials").insertOne({ id: "db-test" });
  await db
    .collection("rooms")
    .updateOne(
      { "data.owner": teacher.id },
      {
        $set: {
          "data.tasks.0.work": [
            { student: learner.id, file: "db-test", text: "test" },
          ],
        },
      },
    );
  await remove(student.password).expect(202, { pending: true });
  const confirm = (email: string) =>
    api
      .post("/api/v1/account/confirm-deletion")
      .send({ confirm:true, token: mail.link(email).hash.slice(1) });
  await confirm(student.email).expect(200, { pending: false });
  await roster(learner.token).expect(401);
  assert.equal(await db.collection("materials").countDocuments(), 0);
  const remaining = (await roster(teacher.token).expect(200)).body;
  assert(!JSON.stringify(remaining).includes(learner.id));
  await api
    .post(endpoint)
    .send({ ...instructor, confirm: true })
    .expect(202, { pending: true });
  await confirm(instructor.email).expect(202, { pending: true });
  await roster(teacher.token).expect(401);
  await login(instructor).expect(401);
  await assert.rejects(
    deleteAccount({ pendingId: teacher.id, successorId: learner.id }),
  );
  const successor = {
    name: "Next",
    email: "next@example.org",
    password: randomUUID(),
  };
  await register(successor, true);
  const next = (await login(successor).expect(200)).body;
  await deleteAccount({ pendingId: teacher.id, successorId: next.id });
  assert.equal((await roster(next.token).expect(200)).body[0].id, rooms[0].id);
  assert.equal(await db.collection("users").countDocuments(), 2);
  await login(admin).expect(200);
  console.log(
    "Review accounts, protected admin, account deletion and transfer passed",
  );
} finally {
  await mongoose.disconnect();
  await dbServer.stop();
}
