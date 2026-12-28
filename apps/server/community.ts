import { randomUUID } from "node:crypto";
import type { Router } from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import sharp from "sharp";
import { z } from "zod";
import {
  genders,
  defaults,
  sensitiveFields,
  type Preferences,
  validPhone,
  type Person,
  type PersonalDetails,
} from "../../packages/shared/community.ts";
import type { Room } from "../../packages/shared/index.ts";
import { check, Invalid } from "./domain.ts";
import { multipart, payload, readMaterial, saveMaterial } from "./material.ts";

export const detailsSchema = z
  .object({
    institution: z.string().trim().max(150),
    department: z.string().trim().max(120),
    program: z.string().trim().max(120),
    yearLevel: z.string().trim().max(40),
    birthday: z.union([
      z.literal(""),
      z.iso
        .date()
        .refine(
          (day) =>
            day >= "1900-01-01" && day <= new Date().toISOString().slice(0, 10),
        ),
    ]),
    gender: z.union([z.literal(""), z.enum(genders)]),
    address: z.string().trim().max(300),
    contactNumber: z
      .string()
      .trim()
      .max(32)
      .refine((value) => !value || validPhone(value)),
    bio: z.string().trim().max(1000),
  })
  .partial();

export type Member = Person &
  PersonalDetails & {
    email?: string;
    createdAt?: Date;
    profileKey?: string;
    blocked?: string[];
    privacy?: Partial<Preferences>;
    emailVerified?: boolean;
    deletionRequestedAt?: Date;
    pushTokens?: string[];
    lastMessageAt?: Date;
  };
export const members = () =>
  mongoose.connection.db!.collection<Member>("users");
export const classes = () =>
  mongoose.connection.db!.collection<{ data: Room }>("rooms");
export const activeAccount = {
  suspended:{$ne:true},
  deletionRequestedAt: { $exists: false },
  $or: [
    { emailVerified: true },
    { teacher: true, emailVerified: { $exists: false } },
  ],
};
export function person({
  id,
  name,
  teacher,
  admin,
  photo,
  institution,
}: Person): Person {
  return { id, name, teacher, admin, photo, institution };
}
export const publicFields = {
  id: 1,
  name: 1,
  teacher: 1,
  admin: 1,
  institution: 1,
  photo: 1,
  _id: 0,
};
export function enrolled(id: string) {
  return { "data.members": { $elemMatch: { id, active: true } } };
}
export async function sharedRooms(user: Person) {
  return classes()
    .find(user.teacher ? { "data.owner": user.id } : enrolled(user.id), {
      projection: {
        "data.name": 1,
        "data.owner": 1,
        "data.members.id": 1,
        "data.members.active": 1,
      },
    })
    .toArray();
}
export function includesUser(room: Room, id: string) {
  return room.owner === id || room.members.some((m) => m.active && m.id === id);
}
export async function populateMembers(rooms: Room[]) {
  const ids = [...new Set(rooms.flatMap((r) => r.members.map((m) => m.id)))];
  if (!ids.length) return;
  const profiles = new Map(
    (
      await members()
        .find(
          { id: { $in: ids }, ...activeAccount },
          { projection: publicFields },
        )
        .toArray()
    ).map((m) => [m.id, m]),
  );
  for (const room of rooms)
    for (const member of room.members) {
      const profile = profiles.get(member.id);
      if (profile) {
        member.name = profile.name;
        member.photo = profile.photo;
      }
    }
}
export async function community(
  api: Router,
  changed: (id: string, peer?: string, visible?: boolean) => void,
) {
  await members().createIndex({ id: 1 }, { unique: true });
  await classes().createIndex({
    "data.members.id": 1,
    "data.members.active": 1,
  });
  await classes().createIndex({ "data.owner": 1 });
  await members().createIndex({ photo: 1 }, { sparse: true });
  await members().createIndex(
    { profileKey: 1 },
    { sparse: true, unique: true },
  );
  api.get("/settings", (_req, res) => {
    const u = res.locals.user;
    res
      .set("Cache-Control", "private, no-store")
      .json({
        ...detailsSchema.parse(u),
        name: u.name,
        version: u.settingsVersion ?? 0,
        photo: u.photo,
        compact: !!u.compact,
      });
  });
  const prefs = z.partialRecord(
    z.enum(Object.keys(defaults) as (keyof Preferences)[]),
    z.boolean(),
  );
  api.get("/preferences", (_req, res) =>
    res
      .set("Cache-Control", "private, no-store")
      .json({ ...defaults, ...res.locals.user.privacy }),
  );
  api.post("/preferences", async (req, res) => {
    const patch = prefs.parse(req.body);
    const fields = Object.entries(patch).map(([k, v]) => ["privacy." + k, v]);
    check(fields.length);
    const user = await members().findOneAndUpdate(
      { id: res.locals.user.id },
      { $set: Object.fromEntries(fields) },
      { returnDocument: "after", projection: { privacy: 1, id: 1 } },
    );
    check(user);
    if ("online" in patch || "readReceipts" in patch)
      changed(user.id, undefined, patch.online);
    res.json({ ...defaults, ...user.privacy });
  });
  api.get("/blocks", async (_req, res) => {
    const rows = await members()
      .find(
        { id: { $in: res.locals.user.blocked ?? [] } },
        { projection: publicFields },
      )
      .toArray();
    res.json(rows.map(person));
  });
  const limit = rateLimit({
    limit: 15,
    windowMs: 60000,
    keyGenerator: (_req, res) => res.locals.user.id,
  });
  api.post("/users/:id/block", limit, async (req, res) => {
    const id = z.uuid().parse(req.params.id),
      viewer = res.locals.user.id;
    const block = z.boolean().parse(req.body.block);
    check(
      id !== viewer &&
        (!block ||
          (await members().findOne(
            { id, ...activeAccount },
            { projection: { id: 1 } },
          ))),
    );
    await members().updateOne(
      { id: viewer },
      block ? { $addToSet: { blocked: id } } : { $pull: { blocked: id } },
    );
    changed(viewer, id);
    res.json({ ok: true });
  });
  api.post("/users/:id/report", limit, async (req, res) => {
    const target = z.uuid().parse(req.params.id),
      reporter = res.locals.user.id;
    const reason = z.string().trim().min(1).max(500).parse(req.body.reason);
    check(
      target !== reporter &&
        (await members().findOne(
          { id: target, ...activeAccount },
          { projection: { id: 1 } },
        )),
    );
    await mongoose.connection
      .db!.collection("reports")
      .insertOne({ target, reporter, reason, createdAt: new Date() });
    res.json({ ok: true });
  });
  api.post(
    "/settings/photo",
    rateLimit({
      windowMs: 60000,
      limit: 10,
      keyGenerator: (_req, res) => res.locals.user.id,
    }),
    multipart,
    payload,
    async (req, res) => {
      const id: string = res.locals.user.id;
      check(req.file || req.body?.removeFile === true, "Choose a photo.");
      if (req.file) {
        await normalizePhoto(req.file);
      }
      const photo = await mongoose.connection.transaction(async (session) => {
        const user = await members().findOne(
          { id, ...activeAccount },
          { session, projection: { photo: 1 } },
        );
        check(user);
        const record = { file: user.photo };
        await saveMaterial(req, record, session);
        await members().updateOne(
          { id },
          record.file
            ? { $set: { photo: record.file } }
            : { $unset: { photo: "" } },
          { session },
        );
        return record.file;
      });
      changed(id);
      res.json({ photo: photo ?? null });
    },
  );
  api.get("/photos/:photo", async (req, res) => {
    const photo = z
      .string()
      .regex(/^db-[\da-f-]{36}$/)
      .parse(req.params.photo);
    check(
      await members().findOne(
        { photo, ...activeAccount },
        { projection: { id: 1 } },
      ),
      "Photo unavailable.",
    );
    const file = await readMaterial(photo);
    res
      .set("Cache-Control", "private, no-store")
      .json({ uri: "data:image/jpeg;base64," + file.data.toString("base64") });
  });
  api.get("/users", async (req, res) => {
    const user: Member = res.locals.user;
    const { q, role, page } = z
      .object({
        q: z.string().trim().max(100).default(""),
        role: z
          .enum(["All", "Students", "Instructors", "Administrators"])
          .default("All"),
        page: z.coerce.number().int().min(1).max(10000).default(1),
      })
      .parse(req.query);
    const name = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rooms = await sharedRooms(user);
    const people = {
      id: { $nin: [user.id, ...(user.blocked ?? [])] },
      blocked: { $ne: user.id },
      "privacy.discoverable": { $ne: false },
      ...(role === "All"
        ? {}
        : role === "Administrators"
          ? { admin: true }
          : { teacher: role === "Instructors", admin: { $ne: true } }),
    };
    const rows = await members()
      .find(
        { ...activeAccount, ...people, name: { $regex: name, $options: "i" } },
        { projection: publicFields },
      )
      .sort({ name: 1, id: 1 })
      .skip((page - 1) * 20)
      .limit(21)
      .toArray();
    res.set("Cache-Control", "private, no-store").json({
      more: rows.length > 20,
      items: rows.slice(0, 20).map((row) => {
        const shared = rooms.filter(({ data }) =>
          includesUser(data, row.id),
        ).length;
        return {
          ...person(row),
          shared,
          canMessage: true,
        };
      }),
    });
  });
  api.get(["/users/:id", "/profiles/:key"], async (req, res) => {
    const user: Member = res.locals.user;
    const lookup = req.params.key
      ? { profileKey: z.uuid().parse(req.params.key) }
      : { id: z.uuid().parse(req.params.id) };
    const target = await members().findOne(
      { ...lookup, ...activeAccount, blocked: { $ne: user.id } },
      {
        projection: {
          ...publicFields,
          _id: 1,
          emailVerified:1,profileKey: 1,
          privacy: 1,
          createdAt: 1,
          email: 1,
          ...Object.fromEntries(
            Object.keys(detailsSchema.shape).map((k) => [k, 1]),
          ),
        },
      },
    );
    check(
      target && !user.blocked?.includes(target.id),
      "This profile is unavailable.",
    );
    const { id } = target,
      own = user.id === id;
    // Legacy accounts acquire a shareable key exactly once, even on concurrent reads.
    if (!target.profileKey) {
      const updated = await members().findOneAndUpdate(
        { id },
        [{ $set: { profileKey: { $ifNull: ["$profileKey", randomUUID()] } } }],
        { projection: { profileKey: 1 }, returnDocument: "after" },
      );
      check(updated?.profileKey);
      target.profileKey = updated.profileKey;
    }
    const rooms = await classes()
      .find(target.teacher ? { "data.owner": id } : enrolled(id), {
        projection: {
          "data.name": 1,
          "data.owner": 1,
          "data.members.id": 1,
          "data.members.active": 1,
          "data.lessons.hidden": 1,
          "data.lessons.draft": 1,
          ...(own && !target.teacher
            ? {
                "data.lessons.done": 1,
                "data.ledger": 1,
                "data.quizzes.id": 1,
                "data.quizzes.hidden": 1,
                "data.quizzes.draft": 1,
              }
            : {}),
        },
      })
      .toArray();
    const shared = rooms.filter(({ data }) => includesUser(data, user.id));
    let lessons = 0,
      awards = 0;
    const students = new Set<string>();
    for (const { data } of rooms) {
      const visible = data.lessons.filter((l) => !l.hidden && !l.draft);
      if (target.teacher) {
        lessons += visible.length;
        for (const student of data.members)
          if (student.active) students.add(student.id);
      } else if (own) {
        lessons += visible.filter((l) => l.done.includes(id)).length;
        const published = new Set(
          data.quizzes.filter((q) => !q.hidden && !q.draft).map((q) => q.id),
        );
        awards += data.ledger.filter(
          (e) => e.student === id && e.amount > 0 && published.has(e.ref),
        ).length;
      }
    }
    const [summary] = target.teacher ? await mongoose.connection.db!.collection("instructorReviews").aggregate([
      {$match:{instructor:id,student:{$nin:user.blocked||[]}}},
      {$lookup:{from:"users",localField:"student",foreignField:"id",pipeline:[{$match:{...activeAccount,blocked:{$ne:user.id}}},{$project:{_id:1}}],as:"author"}},
      {$match:{"author.0":{$exists:true}}},
      {$group:{_id:null,count:{$sum:1},rating:{$avg:{$avg:"$scores"}}}}
    ]).toArray():[];
    const stats = target.teacher
      ? [
          {
            label: target.admin ? "Classes managed" : "Classes taught",
            value: rooms.length,
          },
          ...(summary?[{label:"Reviews",value:summary.count},{label:"Rating ★",value:Number(summary.rating.toFixed(2))}]:[]),
          { label: "Students", value: students.size },
          { label: "Published lessons", value: lessons },
        ]
      : own
        ? [
            { label: "Classes", value: rooms.length },
            { label: "Lessons completed", value: lessons },
            { label: "Merit awards", value: awards },
          ]
        : [
            { label: "Active classes", value: rooms.length },
            { label: "Shared classes", value: shared.length },
          ];
    const joined = target.createdAt ?? target._id.getTimestamp?.();
    res.set("Cache-Control", "private, no-store").json({
      ...person(target),
      verified:target.emailVerified===true,profileKey: target.profileKey,
      bio: target.bio,
      department: target.department,
      program: target.program,
      yearLevel: target.yearLevel,
      ...Object.fromEntries(
        sensitiveFields
          .filter((k) => own || target.privacy?.[k] === true)
          .map((k) => [k, target[k]]),
      ),
      joined: joined && joined.getTime() <= Date.now() ? joined : undefined,
      shared: shared.length,
      classes: shared.map((r) => r.data.name),
      stats,
      lessons,
      awards,
      canMessage: !own,
    });
  });
}

export async function normalizePhoto(file:Express.Multer.File,product=false){
        try {
          const image = sharp(file.buffer, {
            limitInputPixels: 50000000,
            failOn: "error",
          });
          const { format } = await image.metadata();
          if (!["jpeg", "png", "webp", "heif"].includes(format ?? ""))
            throw Error();
          // Decode, strip embedded metadata and store only a bounded, square rendition.
          file.buffer = await image
            .autoOrient()
            .resize(512, 512, { fit: product?"contain":"cover",background:"#ffffff" })
            .jpeg({ quality: 82 })
            .toBuffer();
          file.originalname = product?"reward.jpg":"profile.jpg";
          file.mimetype = "image/jpeg";
        } catch {
          throw new Invalid("Choose a valid photo up to 8 MB.");
        }
}
