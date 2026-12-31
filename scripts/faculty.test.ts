import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import mongoose from "mongoose";
import { captureMail } from "./mail.ts";
import { parseLink } from "../packages/shared/emailLinks.ts";
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const mail = captureMail(),
  password = randomUUID(),
  email = "admin@example.org";
Object.assign(process.env, {
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: password,
  JWT_SECRET: randomUUID(),
  MONGO_URI: db.getUri(),
  WEB_ORIGIN: "https://school.example.org",
});
try {
  const { app, register } = await import("../apps/server/api.ts");
  const api = request(app),
    post = (p: string, b: object, t = "") =>
      api
        .post("/api/v1/" + p)
        .auth(t, { type: "bearer" })
        .send(b);
  const admin = (await post("login", { email, password }).expect(200)).body;
  const invite = {
    action: "invite",
    email: "teach@example.org",
    name: "Maria",
  };
  await post("instructors", invite, admin.token).expect(200);
  await post("instructors", invite, admin.token).expect(400);
  const url = mail.link(invite.email);
  const link = parseLink(url.pathname + "/", encodeURIComponent(url.hash))!;
  assert(link);
  await post("auth/inspect", link).expect(200);
  await post("auth/inspect", link).expect(200);
  const teacher = (await post("login", link).expect(200)).body;
  const lesson = (format: string, videoUrl?: string) => ({
    kind: "lesson",
    format,
    videoUrl,
    id: randomUUID(),
    room: room.id,
    title: "Test",
    body: "Introduction",
    version: 0,
    publish: true,
  });
  const room = (
    await post("rooms", { name: "Math" }, teacher.token).expect(200)
  ).body;
  await post("editor", lesson("Text"), teacher.token).expect(200);
  await post(
    "editor",
    lesson("Video", "https://example.org/test.mp4"),
    teacher.token,
  ).expect(200);
  await post(
    "editor",
    lesson("Video", "javascript:void(0)"),
    teacher.token,
  ).expect(400);
  await post("editor", lesson("File"), teacher.token).expect(400);
  const video = lesson("Video");
  function box(type: string, body: Buffer) {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(body.length + 8);
    header.write(type, 4);
    return Buffer.concat([header, body]);
  }
  // Structural MP4 fixture, no decoder or real student materials required.
  const handler = box(
    "hdlr",
    Buffer.concat([Buffer.alloc(8), Buffer.from("vide")]),
  );
  const bytes = Buffer.concat([
    box("ftyp", Buffer.from("isom0000")),
    box("moov", box("trak", box("mdia", handler))),
    box("mdat", Buffer.alloc(128)),
  ]);
  const upload = (b: Buffer) =>
    api
      .post("/api/v1/editor")
      .auth(teacher.token, { type: "bearer" })
      .field("payload", JSON.stringify(video))
      .attach("file", b, "practice.mp4");
  await upload(bytes.subarray(0, bytes.length - 4)).expect(400);
  await upload(bytes).expect(200);
  const file = "files/" + room.id + "/" + video.id;
  const ticket = (await post(file, {}, teacher.token).expect(200)).body.url;
  await api
    .get(ticket + "?inline=1")
    .set("Range", "bytes=0-15")
    .expect(206)
    .expect("Content-Length", "16")
    .expect("Content-Type", "video/mp4");
  await register({ email: "student@example.org", name: "Alex", password });
  const user = (
    await post("login", { email: "student@example.org", password }).expect(200)
  ).body;
  const review = {
    action: "create",
    scores: [4, 5, 4, 5, 4],
    text: "Very clear",
  };
  await post(file, {}, user.token).expect(400);
  const path = "reviews/" + teacher.id;
  await post(path, review, user.token).expect(403);
  await post(path, review, teacher.token).expect(403);
  await post("instructors", invite, user.token).expect(403);
  const rename={action:"edit",id:teacher.id,name:"Instructor Test"};
  await post("instructors",rename,teacher.token).expect(403);
  await post("instructors",{...rename,id:admin.id},admin.token).expect(400);
  const updated=await post("instructors",rename,admin.token).expect(200);
  assert(updated.body.teachers.some((t:{id:string;name:string})=>t.id===teacher.id&&t.name===rename.name));
  await post("rooms/" + room.code + "/join", {}, user.token).expect(200);
  await post(
    "rooms/" + room.id + "/approveStudent",
    { id: user.id },
    teacher.token,
  ).expect(200);
  assert.equal(
    (await post(path, review, user.token).expect(200)).body.average,
    4.4,
  );
  const profile = await api
    .get("/api/v1/users/" + teacher.id)
    .auth(user.token, { type: "bearer" })
    .expect(200);
  assert(
    profile.body.stats.some(
      (s: { label: string; value: number }) =>
        s.label === "Rating ★" && s.value === 4.4,
    ),
  );
  assert(!profile.body.email);
  await post(file, {}, user.token).expect(200);
  await post(path, review, user.token).expect(400);
  await post(path, { ...review, action: "edit" }, user.token).expect(200);
  await post(path, { action: "delete" }, user.token).expect(200);
  const remove = { action:"delete", id:teacher.id };
  await post("instructors",remove,teacher.token).expect(403);
  await post("instructors",remove,user.token).expect(403);
  const {deleteAccount}=await import("../apps/server/accountDeletion.ts");
  for(const managedInstructorId of [admin.id,user.id])
    await assert.rejects(deleteAccount({managedInstructorId}),/unavailable/);
  await post("instructors",remove,admin.token).expect(400);
  await post(
    "instructors",
    { action: "suspend", id: teacher.id },
    admin.token,
  ).expect(400);
  await post(
    "instructors",
    { action: "assign", owner: teacher.id, id: admin.id, room: room.id },
    admin.token,
  ).expect(400);
  const owned = await api.get("/api/v1/rooms").auth(teacher.token,{type:"bearer"}).expect(200);
  assert.equal(owned.body.find((r:{id:string})=>r.id===room.id).owner,teacher.id);
  await post("rooms/"+room.id+"/deleteClass",{},teacher.token).expect(200);
  await post(
    "instructors",
    { action: "suspend", id: teacher.id },
    admin.token,
  ).expect(200);
  await api
    .get("/api/v1/rooms")
    .auth(teacher.token, { type: "bearer" })
    .expect(401);
  const removed=await post("instructors",remove,admin.token).expect(200);
  assert(!removed.body.teachers.some((x:{id:string})=>x.id===teacher.id));
  await post("instructors",remove,admin.token).expect(400);
  console.log(
    "Faculty authorization, ownership protection, lessons and review lifecycle passed",
  );
} finally {
  await mongoose.disconnect();
  await db.stop();
}
