import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import mongoose from "mongoose";

const webOrigin = "https://cogni-learning.online";
const renderOrigin = "https://acadquest-fq5h.onrender.com";
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
try {
  process.env.NODE_ENV = "production";
  process.env.MONGO_URI = mongo.getUri();
  process.env.JWT_SECRET = randomUUID();
  process.env.APP_URL=webOrigin;process.env.API_URL=renderOrigin;
  process.env.WEB_ORIGIN = `${webOrigin},${renderOrigin}`;
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
  const { app, register } = await import("../apps/server/api.ts");
  const api = request(app);
  const credentials = {
    name: "Origin Test",
    email: "origin-test@example.org",
    password: randomUUID(),
  };
  await register(credentials, true);

  const login = await api
    .post("/api/v1/login")
    .set("Origin", webOrigin)
    .send(credentials)
    .expect(200);
  assert.equal(login.headers["access-control-allow-origin"], webOrigin);
  assert.equal(login.headers["access-control-allow-credentials"], "true");
  const cookie = login.headers["set-cookie"]?.[0];
  assert(cookie?.includes("HttpOnly"));
  assert(cookie?.includes("Secure"));
  assert(cookie?.includes("SameSite=Strict"));
  assert(cookie?.includes("Path=/api/v1/refresh"));
  assert(!/; Domain=/i.test(cookie || ""));

  const session = await api
    .post("/api/v1/refresh/session")
    .set("Origin", webOrigin)
    .set("Cookie", cookie!.split(";")[0])
    .send({})
    .expect(200);
  assert.equal(session.body.authenticated, true);
  assert.equal(session.headers["access-control-allow-origin"], webOrigin);

  const rotated = await api
    .post("/api/v1/refresh")
    .set("Origin", webOrigin)
    .set("Cookie", cookie!.split(";")[0])
    .send({})
    .expect(200);
  const nextCookie = rotated.headers["set-cookie"]?.[0];
  assert(nextCookie?.includes("Secure"));
  assert.notEqual(nextCookie?.split(";")[0], cookie!.split(";")[0]);

  const preflight = await api
    .options("/api/v1/refresh/session")
    .set("Origin", webOrigin)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "content-type,authorization")
    .expect(204);
  assert.equal(preflight.headers["access-control-allow-origin"], webOrigin);
  assert.equal(preflight.headers["access-control-allow-credentials"], "true");

  await api
    .post("/api/v1/refresh/session")
    .set("Origin", renderOrigin)
    .send({})
    .expect(200);
  await api
    .post("/api/v1/refresh/session")
    .set("Origin", "https://not-authorized.example")
    .send({})
    .expect(403);
  await api
    .post("/api/v1/refresh")
    .set("Origin", webOrigin)
    .set("Cookie", "refresh=" + "0".repeat(80))
    .send({})
    .expect(401);

  await api
    .post("/api/v1/logout")
    .set("Origin", webOrigin)
    .set("Authorization", "Bearer " + rotated.body.token)
    .set("Cookie", nextCookie!.split(";")[0])
    .send({})
    .expect(200);
  const loggedOut = await api
    .post("/api/v1/refresh/session")
    .set("Origin", webOrigin)
    .set("Cookie", nextCookie!.split(";")[0])
    .send({})
    .expect(200);
  assert.equal(loggedOut.body.authenticated, false);
  console.log("Custom-origin CORS, secure cookie, refresh rotation and logout passed");
} finally {
  await mongoose.disconnect();
  await mongo.stop();
}
