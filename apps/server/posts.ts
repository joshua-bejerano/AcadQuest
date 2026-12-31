import {
  activityPage,
  type ActivityRef,
} from "../../packages/shared/activity.ts";
import type { Router } from "express";
import mongoose, { type ClientSession } from "mongoose";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { check, Invalid } from "./domain.ts";
import { classes, includesUser, members } from "./community.ts";
import {
  multipart,
  payload,
  readMaterial,
  saveMaterial,
  retireMaterial,
} from "./material.ts";
import { postsChanged } from "./messages.ts";
import { queuePush } from "./push.ts";
import { roleOf } from "../../packages/shared/community.ts";
import type { Material } from "../../packages/shared/access.ts";
import { externalLink } from "../../packages/shared/postTypes.ts";

const id = z.uuid();
const text = z.string().trim().min(1).max(1500);
const poll = z
  .object({
    options: z.array(z.string().trim().min(1).max(100)).min(2).max(10),
    multiple: z.boolean(),
    closes: z.number().int().positive().max(8640000000000000).optional(),
    visibility: z.enum(["Always", "After voting", "After closing"]),
  })
  .strict();
const change = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("publish"),
    id: id.optional(),
    title: z.string().trim().min(1).max(180),
    text: z.string().trim().min(1).max(5000),
    accessAt: z.number().int().positive().max(8640000000000000),
    link: z.string().trim().max(2048).default(""),
    poll: poll.optional(),
    removeFile: z.boolean().optional(),
  }),
  z.object({ action: z.literal("pin"), id, pinned: z.boolean() }),
  z.object({ action: z.literal("delete"), id }),
  z.object({
    action: z.literal("vote"),
    id,
    choices: z.array(z.number().int().nonnegative()).min(1).max(10),
  }),
  z.object({ action: z.literal("comment"), id, text, parent: id.optional() }),
  z.object({ action: z.literal("editComment"), id, comment: id, text }),
  z.object({ action: z.literal("deleteComment"), id, comment: id }),
]);
type Entry = {
  id: string;
  author: string;
  time: number;
  text: string;
  parent?: string;
  removed?: boolean;
};
type Post = Material &
  Entry & {
    room: string;
    title?: string;
    accessAt?: number;
    notifyAt?: number;
    link: string;
    pinned: boolean;
    announcement?: boolean;
    poll?: z.infer<typeof poll>;
    votes: { user: string; choices: number[] }[];
    comments: Entry[];
  };
export const posts = () =>
  mongoose.connection.db!.collection<Post>("classPosts");

export async function removePosts(room: string, session: ClientSession) {
  for await (const p of posts().find(
    { room, file: { $exists: true } },
    { session, projection: { file: 1 } },
  ))
    if (p.file) await retireMaterial(p.file, session);
  await posts().deleteMany({ room }, { session });
}
// The existing time field is the publication instant, including for legacy posts.
// Apply the same boundary to metadata, full posts, attachments and interactions.
function visiblePosts(room: string, owner: boolean) {
  return owner ? { room } : { room, time: { $lte: Date.now() } };
}

export async function releasePosts(now: number) {
  for await (const candidate of posts().find(
    { notifyAt: { $lte: now } },
    { projection: { id: 1 } },
  )) {
    await mongoose.connection.transaction(async (session) => {
      const post = await posts().findOneAndUpdate(
        { id: candidate.id, notifyAt: { $lte: now } },
        { $unset: { notifyAt: "" } },
        { session, returnDocument: "after", projection: { room: 1, id: 1 } },
      );
      if (!post) return;
      const row = await classes().findOne(
        { "data.id": post.room },
        { session, projection: { "data.members": 1 } },
      );
      if (row)
        await queuePush(
          row.data.members.filter((m) => m.active).map((m) => m.id),
          { kind: "post", room: post.room, item: post.id },
          session,
        );
    });
  }
}
export async function discussion(api: Router) {
  await posts().createIndex({ notifyAt: 1 }, { sparse: true });
  await posts().createIndex({ room: 1, time: -1, id: 1 });
  await posts().createIndex({ room: 1, pinned: -1, time: -1, id: 1 });
  await posts().createIndex({ id: 1 }, { unique: true });
  const publicationFields: Record<string, 1> = {};
  for (const key of ["lessons", "tasks", "quizzes"])
    for (const field of ["id", "publishedAt", "hidden", "draft"])
      publicationFields["data." + key + "." + field] = 1;
  async function access(
    room: string,
    user: string,
    session?: ClientSession,
    timeline = false,
  ) {
    const r = await classes().findOne(
      { "data.id": room },
      {
        session,
        projection: {
          "data.owner": 1,
          "data.members": 1,
          ...(timeline && publicationFields),
        },
      },
    );
    check(r && includesUser(r.data, user), "Class unavailable.");
    return r.data;
  }
  api.get("/posts/:room", async (req, res) => {
    const room = String(req.params.room),
      me = res.locals.user.id;
    const timeline = req.query.timeline === "1";
    const r = await access(room, me, undefined, timeline);
    const manage = r.owner === me;
    const visible = visiblePosts(room, manage);
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(10)
      .parse(req.query.limit || 5);
    const page = z.coerce
      .number()
      .int()
      .nonnegative()
      .max(100000)
      .parse(req.query.page || 0);
    let entries: ActivityRef[] | undefined;
    let more: boolean;
    let list: Post[];
    if (timeline) {
      // Read only publication metadata. Material bodies and submissions remain
      // in the permission-filtered room view. Hydrate just this page's posts.
      const materials: ActivityRef[] = [];
      for (const [key, section] of [
        ["lessons", "Lessons"],
        ["tasks", "Activities"],
        ["quizzes", "Assessments"],
      ] as const)
        for (const item of r[key])
          if (!item.hidden && !item.draft)
            materials.push({
              id: item.id,
              section,
              time: item.publishedAt || 0,
            });
      const offset = page * limit;
      // Even if every material precedes this page, earlier posts cannot appear.
      const skip = Math.max(0, offset - materials.length);
      const refs = await posts()
        .find(visible, { projection: { _id: 0, id: 1, time: 1 } })
        .sort({ time: -1, id: 1 })
        .skip(skip)
        .limit(offset - skip + limit + 1)
        .toArray();
      ({ entries, more } = activityPage(materials, refs, offset - skip, limit));
      const postIds = entries.filter((x) => !x.section).map((x) => x.id);
      list = postIds.length
        ? await posts()
            .find({ ...visible, id: { $in: postIds } })
            .toArray()
        : [];
    } else {
      list = await posts()
        .find(visible)
        .sort({ pinned: -1, time: -1, id: 1 })
        .skip(page * limit)
        .limit(limit + 1)
        .toArray();
      more = list.length > limit;
      if (more) list.pop();
    }
    const ids = [
      ...new Set(
        list.flatMap((p) => [p.author, ...p.comments.map((c) => c.author)]),
      ),
    ];
    const people = new Map(
      (
        await members()
          .find(
            { id: { $in: ids } },
            { projection: { name: 1, id: 1, teacher: 1, admin: 1, photo: 1 } },
          )
          .toArray()
      ).map((u) => [u.id, { name: u.name, role: roleOf(u), photo: u.photo }]),
    );
    function author(e: Entry) {
      return {
        mine: e.author === me,
        person: people.get(e.author) ?? { name: "Former member", role: "" },
      };
    }
    res.set("Cache-Control", "private, no-store").json({
      manage,
      entries,
      more,
      posts: list.map((p) => {
        const { poll, votes } = p;
        const choices = votes.find((v) => v.user === me)?.choices;
        const closed = !!poll?.closes && Date.now() >= poll.closes;
        const results =
          manage ||
          poll?.visibility === "Always" ||
          (poll?.visibility === "After voting" && choices) ||
          (poll?.visibility === "After closing" && closed);
        return {
          id: p.id,
          time: p.time,
          title: p.title,
          accessAt: p.accessAt ?? p.time,
          ...author(p),
          text: p.text,
          link: p.link,
          pinned: p.pinned,
          announcement: p.announcement,
          image: p.file,
          poll: poll && {
            ...poll,
            closed,
            choices,
            locked: manage && votes.length > 0,
            counts: results
              ? poll.options.map(
                  (_, i) => votes.filter((v) => v.choices.includes(i)).length,
                )
              : undefined,
          },
          comments: p.comments.map((c) => ({
            id: c.id,
            parent: c.parent,
            time: c.time,
            text: c.text,
            removed: c.removed,
            ...(!c.removed && author(c)),
          })),
        };
      }),
    });
  });
  api.get("/posts/:room/:post/image", async (req, res) => {
    const room = String(req.params.room);
    const r = await access(room, res.locals.user.id);
    const p = await posts().findOne({
      ...visiblePosts(room, r.owner === res.locals.user.id),
      id: req.params.post,
    });
    check(p?.file, "Image unavailable.");
    const f = await readMaterial(p.file);
    res
      .set("Cache-Control", "private, no-store")
      .json({ uri: "data:image/jpeg;base64," + f.data.toString("base64") });
  });
  api.post("/posts/:room", multipart, payload, async (req, res) => {
    const room = String(req.params.room),
      me: string = res.locals.user.id;
    const parsed = change.safeParse(req.body);
    check(
      parsed.success,
      "Check the title, description, access date and attachments.",
    );
    const body = parsed.data;
    if (req.file) {
      check(body.action === "publish" && (await access(room, me)).owner === me);
      try {
        const image = sharp(req.file.buffer, { limitInputPixels: 32000000 });
        const info = await image.metadata();
        if (!["jpeg", "png"].includes(info.format)) throw Error();
        req.file.buffer = await image
          .rotate()
          .resize({
            width: 1440,
            height: 1440,
            fit: "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 82 })
          .toBuffer();
        req.file.originalname = "post.jpg";
        req.file.mimetype = "image/jpeg";
      } catch {
        throw new Invalid(
          "Choose a valid JPEG or PNG image up to 32 megapixels.",
        );
      }
    }
    await mongoose.connection.transaction(async (session) => {
      const r = await access(room, me, session),
        owner = r.owner === me;
      // Serialize membership changes and class deletion with discussion writes.
      await classes().updateOne(
        { "data.id": room },
        { $inc: { discussionRevision: 1 } },
        { session },
      );
      const existing = body.id
        ? await posts().findOne(
            { ...visiblePosts(room, owner), id: body.id },
            { session },
          )
        : null;
      check(existing || !body.id, "Post unavailable.");
      const shouldNotify = !existing || !!existing.notifyAt;
      const now = Date.now();
      const p: Post = existing ?? {
        room,
        id: randomUUID(),
        author: me,
        time: now,
        text: "",
        link: "",
        votes: [],
        pinned: false,
        comments: [],
      };
      switch (body.action) {
        case "publish": {
          check(owner);
          const { poll, link, title, accessAt } = body;
          // Editing an already published post must not move it above newer work.
          if (!existing || existing.time > now || accessAt > now) {
            p.time = Math.max(now, accessAt);
          }
          p.accessAt = accessAt;
          p.title = title;
          if (p.time > now) p.notifyAt = p.time;
          else delete p.notifyAt;
          check(!link || externalLink(link), "Use a valid HTTPS link.");
          if (poll) {
            check(
              !poll.closes || poll.closes > accessAt,
              "Voting must close after the access date.",
            );
            check(
              new Set(poll.options.map((o) => o.toLowerCase())).size ===
                poll.options.length,
              "Use different answer options.",
            );
            check(
              poll.visibility !== "After closing" || poll.closes,
              "Choose a closing time.",
            );
            check(
              !poll.closes ||
                poll.closes > now ||
                poll.closes === p.poll?.closes,
              "Choose a future closing time.",
            );
          }
          check(
            !p.votes.length || JSON.stringify(poll) === JSON.stringify(p.poll),
            "A poll with votes cannot be changed.",
          );
          p.text = body.text;
          p.link = link;
          p.poll = poll;
          await saveMaterial(req, p, session);
          if (p.time <= now && shouldNotify)
            await queuePush(
              r.members.filter((m) => m.active).map((m) => m.id),
              { kind: "post", room, item: p.id },
              session,
            );
          break;
        }
        case "delete":
          check(owner);
          if (p.file) await retireMaterial(p.file, session);
          await posts().deleteOne({ room, id: p.id }, { session });
          return;
        case "pin":
          check(owner);
          p.pinned = body.pinned;
          break;
        case "vote": {
          const q = p.poll,
            choices = body.choices;
          check(
            !owner && !res.locals.user.teacher && q,
            "Only enrolled students can vote.",
          );
          check(!q.closes || now < q.closes, "Voting has closed.");
          check(
            !p.votes.some((v) => v.user === me),
            "Your vote has already been recorded.",
          );
          check(
            (q.multiple || choices.length === 1) &&
              new Set(choices).size === choices.length &&
              choices.every((i) => i < q.options.length),
            "Invalid choices.",
          );
          p.votes.push({ user: me, choices });
          break;
        }
        case "comment": {
          check(
            p.comments.length < 500,
            "This discussion has reached 500 comments.",
          );
          const parent = p.comments.find((c) => c.id === body.parent);
          check(
            !body.parent || (parent && !parent.removed),
            "Comment unavailable.",
          );
          p.comments.push({
            author: me,
            time: now,
            id: randomUUID(),
            text: body.text,
            parent: body.parent,
          });
          const recipient = parent?.author || r.owner;
          if (recipient !== me && includesUser(r, recipient))
            await queuePush(
              [recipient],
              { kind: "postReply", room, item: p.id },
              session,
            );
          break;
        }
        default: {
          const c = p.comments.find((x) => x.id === body.comment);
          check(
            c &&
              !c.removed &&
              (c.author === me || (owner && body.action === "deleteComment")),
          );
          if (body.action === "editComment") c.text = body.text;
          else {
            c.removed = true;
            c.text = "";
            c.author = "";
          }
        }
      }
      if (existing)
        await posts().replaceOne({ room, id: p.id }, p, { session });
      else await posts().insertOne(p, { session });
    });
    void postsChanged(room).catch(() => {});
    res.json({ ok: true });
  });
}
