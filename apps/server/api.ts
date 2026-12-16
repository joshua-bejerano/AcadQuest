import { upload, download } from "./files.ts";
import multer from "multer";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { act, check, expire, Invalid } from "./domain.ts";
import type { Room } from "../../packages/shared/index.ts";
const secret = z.string().min(32).parse(process.env.JWT_SECRET);
const origin = process.env.WEB_ORIGIN || "http://localhost:5173";
await mongoose.connect(z.string().parse(process.env.MONGO_URI));

type User = {
  id: string;
  name: string;
  email: string;
  password: string;
  teacher: boolean;
};
const users = () => mongoose.connection.db!.collection<User>("users"),
  rooms = () =>
    mongoose.connection.db!.collection<{ data: Room; rev: number }>("rooms"),
  sessions = () =>
    mongoose.connection.db!.collection<{
      sid: string;
      user: string;
      hash: string;
      end: Date;
    }>("sessions");
await Promise.all([
  users().createIndex({ email: 1 }, { unique: true }),
  rooms().createIndex({ "data.code": 1 }, { unique: true }),
  rooms().createIndex({ "data.id": 1 }, { unique: true }),
  sessions().createIndex({ end: 1 }, { expireAfterSeconds: 0 }),
]);
const credentials = z.object({
  email: z.email().toLowerCase(),
  password: z
    .string()
    .min(10)
    .refine((p) => Buffer.byteLength(p) <= 72),
});
export async function register(input: unknown, teacher = false) {
  const b = credentials
    .extend({ name: z.string().trim().min(1).max(100) })
    .parse(input);
  await users().insertOne({
    ...b,
    id: randomUUID(),
    teacher,
    password: await bcrypt.hash(b.password, 12),
  });
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export const app = express(),
  api = express.Router();
app.use(
  helmet(),
  cors({ origin, credentials: true }),
  express.json({ limit: "128kb" }),
);
app.use("/api/v1", api);
api.use(rateLimit({ limit: 240, windowMs: 60000 }), (req, res, next) => {
  if (req.headers.origin && req.headers.origin !== origin)
    return res.sendStatus(403);
  next();
});
api.post("/register", async (req, res) => {
  await register(req.body);
  res.json({ ok: true });
});
api.post(
  ["/login", "/refresh"],
  rateLimit({ limit: 20, windowMs: 60000 }),
  async (req, res) => {
    const refresh = randomBytes(40).toString("hex"),
      hash = digest(refresh),
      sid = randomUUID(),
      end = new Date(Date.now() + 604800000);
    let user: string;
    if (req.path === "/login") {
      const b = credentials.parse(req.body),
        u = await users().findOne({ email: b.email });
      check(
        u && (await bcrypt.compare(b.password, u.password)),
        "Invalid credentials",
      );
      user = u.id;
      await sessions().insertOne({ sid, user, hash, end });
    } else {
      const old =
        req.headers.cookie?.match(/(?:^|; )refresh=([a-f0-9]+)/)?.[1] ??
        z.string().parse(req.body.refresh);
      const s = await sessions().findOneAndUpdate(
        { hash: digest(old), end: { $gt: new Date() } },
        { $set: { sid, hash, end } },
      );
      check(s, "Sign in again");
      user = s.user;
    }
    const u = await users().findOne({ id: user });
    check(u);
    const mobile = !req.headers.origin && req.body.mobile === true;
    if (!mobile)
      res.cookie("refresh", refresh, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        expires: end,
        path: "/api/v1/refresh",
      });
    res.json({
      id: user,
      name: u.name,
      teacher: u.teacher,
      token: jwt.sign({ sid }, secret, { expiresIn: "15m" }),
      refresh: mobile ? refresh : undefined,
    });
  },
);
api.use(async (req, res, next) => {
  let sid: string;
  try {
    sid = (
      jwt.verify(
        req.headers.authorization?.slice(7) || "",
        secret,
      ) as jwt.JwtPayload
    ).sid;
  } catch {
    return res.sendStatus(401);
  }
  const s = await sessions().findOne({ sid, end: { $gt: new Date() } });
  if (!s) return res.sendStatus(401);
  res.locals.user = await users().findOne({ id: s.user });
  res.locals.sid = sid;
  next();
});
api.post("/logout", async (req, res) => {
  await sessions().deleteOne({ sid: res.locals.sid });
  res.clearCookie("refresh", { path: "/api/v1/refresh" });
  res.json({ ok: true });
});
api.get("/rooms", async (req, res) => {
  const u: User = res.locals.user;
  const rows = await rooms()
    .find({ $or: [{ "data.owner": u.id }, { "data.members.id": u.id }] })
    .toArray();
  res.json(
    rows.map(({ data: r }) => {
      if (r.owner === u.id) return r;
      r.members = r.members.filter((m) => m.id === u.id);
      if (!r.members[0]?.active)
        return { id: r.id, name: r.name, members: r.members };
      r.code = "";
      r.attempts = r.attempts.filter((a) => a.student === u.id);
      r.ledger = r.ledger.filter((a) => a.student === u.id);
      r.claims = r.claims.filter((a) => a.student === u.id);
      for (let l of r.lessons) l.done = l.done.filter((x) => x === u.id);
      for (let t of r.tasks) t.work = t.work.filter((x) => x.student === u.id);
      return {
        ...r,
        quizzes: r.quizzes.map((q) => ({
          ...q,
          questions: r.attempts.some((a) => a.quiz === q.id)
            ? q.questions.map(({ prompt, choices }) => ({ prompt, choices }))
            : [],
        })),
      };
    }),
  );
});
api.post("/rooms", async (req, res) => {
  const u: User = res.locals.user;
  check(u.teacher);
  await rooms().insertOne({
    rev: 0,
    data: {
      id: randomUUID(),
      owner: u.id,
      code: randomBytes(6).toString("hex"),
      name: z.string().trim().min(1).max(180).parse(req.body.name),
      members: [],
      tasks: [],
      quizzes: [],
      lessons: [],
      claims: [],
      rewards: [],
      attempts: [],
      ledger: [],
    },
  });
  res.json({ ok: true });
});
api.post(
  "/files/:room/:target",
  multer({ limits: { fileSize: 8388608, files: 1, fields: 1 } }).single("file"),
  async (req, res) => {
    const { room, target } = req.params;
    const row = await rooms().findOne({ "data.id": room });
    check(row);
    const r = row.data,
      u: User = res.locals.user,
      teacher = u.id === r.owner;
    check(teacher || r.members.some((m) => m.id === u.id && m.active));
    const lesson = r.lessons.find((x) => x.id === target);
    const work = r.tasks
      .find((x) => x.id === target)
      ?.work.find((w) => w.student === (teacher ? req.body.student : u.id));
    const item = lesson || work;
    check(item);
    if (!req.file) {
      check(item.file);
      res.json({ url: await download(item.file) });
      return;
    }
    check(
      !item.file && (lesson ? teacher : !teacher && work?.grade === undefined),
    );
    item.file = await upload(req.file);
    const result = await rooms().updateOne(
      { _id: row._id, rev: row.rev },
      { $set: { data: r }, $inc: { rev: 1 } },
    );
    check(result.modifiedCount, "Class changed. Refresh and try again.");
    res.json({ ok: true });
  },
);
api.post("/rooms/:room/:op", async (req, res) => {
  const { room, op } = req.params;
  await mongoose.connection.transaction(async (session) => {
    const row = await rooms().findOne(
      op === "join" ? { "data.code": room } : { "data.id": room },
      { session },
    );
    check(row);
    act(row.data, res.locals.user, op, { ...req.body, code: room });
    await rooms().replaceOne(
      { _id: row._id },
      { data: row.data, rev: row.rev + 1 },
      { session },
    );
  });
  res.json({ ok: true });
});
export async function sweep() {
  for await (const row of rooms().find({
    "data.attempts": {
      $elemMatch: { until: { $lte: Date.now() }, score: { $exists: false } },
    },
  }))
    if (expire(row.data))
      await rooms().updateOne(
        { _id: row._id, rev: row.rev },
        { $set: { data: row.data }, $inc: { rev: 1 } },
      );
}
app.use(((e, req, res, next) => {
  if (
    e instanceof Invalid ||
    e instanceof z.ZodError ||
    e.code === 11000 ||
    e.status === 400 ||
    e instanceof multer.MulterError
  )
    return res.status(400).json({
      error:
        e instanceof Invalid
          ? e.message
          : "Check your details or existing account",
    });
  console.error(e.name);
  res.status(500).json({ error: "Service unavailable" });
}) as express.ErrorRequestHandler);
