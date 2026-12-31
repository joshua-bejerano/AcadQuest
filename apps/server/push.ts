import type { Router } from "express";
import { sendDirect, webKeys, webSchema } from "./directPush.ts";
import { createHash, randomUUID } from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import { z } from "zod";
import { activeAccount, classes, members, type Member } from "./community.ts";
import { check } from "./domain.ts";
import { statusOf } from "../../packages/shared/access.ts";
import type { Room } from "../../packages/shared/index.ts";

type Event =
  | { kind: "message"; sender: string; sequence: number }
  | { kind: "badge" }
  | {
      kind:
        | "post" | "postReply"
        | "classUpdate"
        | "available"
        | "examReminder"
        | "lesson"
        | "activity"
        | "quiz"
        | "grade"
        | "result"
        | "merit"
        | "reward"
        | "claim"
        | "request"
        | "deadline"
        | "reminder";
      room: string;
      item: string;
      due?: number;
      status?: string;
    };
type Job = {
  _id: string;
  event: Event;
  user: string;
  token: string;
  runAt: Date;
  expires: Date;
  tries: number;
  notice?: string;
  ticket?: string;
  lease?: string;
};
const db = () => mongoose.connection.db!;
const jobs = () => db().collection<Job>("pushJobs");
type Notice = {
  _id: string;
  user: string;
  created: Date;
  expires: Date;
  event: Event;
  read: boolean;
};
export const notices = () => db().collection<Notice>("notifications");
const sessions = () =>
  db().collection<{
    user: string;
    sid: string;
    end: Date;
    pushToken?: string;
    webSubscription?: z.infer<typeof webSchema>;
    installation?: string;
  }>("sessions");
const hour = 3600000;
export async function indexPush() {
  await Promise.all([
    notices().createIndex({ user: 1, created: -1, _id: -1 }),
    notices().createIndex({ user: 1, read: 1, expires: 1 }),
    notices().createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    classes().createIndex({ "data.quizzes.end": 1 }),
    classes().createIndex({ "data.quizzes.start": 1 }),
    sessions().createIndex({ pushToken: 1 }, { unique: true, sparse: true }),
    sessions().createIndex({ installation: 1 }, { unique: true, sparse: true }),
    sessions().createIndex({ user: 1, end: 1 }),
    jobs().createIndex({ runAt: 1 }),
    jobs().createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    classes().createIndex({ "data.tasks.due": 1 }),
  ]);
}

const tokenSchema = z
  .string()
  .max(4096)
  .regex(/^(?:(Expo|Exponent)PushToken\[[^\]]+\]|fcm:[\w:-]{30,4092})$/);
const detach = {
  $unset: { pushToken: "", installation: "", webSubscription: "" },
} as const;
export async function registerPush(user: string, sid: string, input: unknown) {
  const { token, installation, account } = z
    .object({
      token: tokenSchema,
      installation: z.uuid().optional(),
      account: z.uuid().optional(),
    })
    .parse(input);
  check(!account || account === user);
  // Refresh rotates the sid in place. Logout, password reset and expiry remove
  // the session and its registration together.
  await sessions().updateMany(
    {
      sid: { $ne: sid },
      $or: [{ pushToken: token }, ...(installation ? [{ installation }] : [])],
    },
    detach,
  );
  await members().updateMany(
    { pushTokens: token },
    { $pull: { pushTokens: token } },
  );
  const result = await sessions().updateOne(
    { sid, user, end: { $gt: new Date() } },
    { $set: { pushToken: token, ...(installation && { installation }) } },
  );
  check(result.matchedCount);
}
export async function unregisterPush(
  user: string,
  sid: string,
  input: unknown,
) {
  const { token } = z
    .object({ token: tokenSchema.optional() })
    .parse(input ?? {});
  await sessions().updateOne(
    { user, sid, ...(token && { pushToken: token }) },
    detach,
  );
  if (token)
    await members().updateOne({ id: user }, { $pull: { pushTokens: token } });
}
async function devices(ids: string[], session?: ClientSession) {
  const result = new Map<string, Set<string>>();
  function add(user: string, token: string) {
    if (!result.has(user)) result.set(user, new Set());
    result.get(user)!.add(token);
  }
  for await (const s of sessions().find(
    {
      user: { $in: ids },
      end: { $gt: new Date() },
      pushToken: { $exists: true },
    },
    { session, projection: { user: 1, pushToken: 1 } },
  ))
    if (s.pushToken) add(s.user, s.pushToken);
  // Older installations are migrated on their next registration.
  for await (const m of members().find(
    { id: { $in: ids }, "pushTokens.0": { $exists: true } },
    { session, projection: { id: 1, pushTokens: 1 } },
  ))
    for (const t of m.pushTokens ?? []) add(m.id, t);
  return result;
}

export async function queuePush(
  ids: string[],
  event: Event,
  session?: ClientSession,
) {
  if (!ids.length) return;
  const now = new Date(),
    records: Job[] = [];
  ids = [...new Set(ids)];
  const keys = new Map<string, string>();
  if (event.kind !== "badge") {
    const setting =
      event.kind === "message"
        ? "privacy.messageNotifications"
        : "privacy.classNotifications";
    ids = await members().distinct(
      "id",
      { id: { $in: ids }, [setting]: { $ne: false } },
      { session },
    );
    if (!ids.length) return;
    const scheduled =
      event.kind === "reminder" ||
      event.kind === "available" ||
      event.kind === "examReminder";
    const rows = ids.map((user) => {
      const _id = scheduled
        ? createHash("sha256")
            .update(
              [user, event.kind, event.room, event.item, event.due].join(":"),
            )
            .digest("hex")
        : randomUUID();
      keys.set(user, _id);
      return {
        _id,
        user,
        event,
        read: false,
        created: now,
        expires: new Date(+now + 30 * 24 * hour),
      };
    });
    if (scheduled) {
      const result = await notices().bulkWrite(
        rows.map((row) => ({
          updateOne: {
            filter: { _id: row._id },
            update: { $setOnInsert: row },
            upsert: true,
          },
        })),
        { session },
      );
      ids = Object.keys(result.upsertedIds).map((i) => rows[Number(i)].user);
      if (!ids.length) return;
    } else await notices().insertMany(rows, { session });
  }
  for (const [user, tokens] of await devices(ids, session))
    for (const token of tokens) {
      const _id =
        event.kind === "reminder"
          ? createHash("sha256")
              .update(
                [event.room, event.item, event.due, user, token].join(":"),
              )
              .digest("hex")
          : randomUUID();
      records.push({
        _id,
        notice: keys.get(user),
        event,
        user,
        token,
        tries: 0,
        runAt: now,
        expires: new Date(+now + 24 * hour),
      });
    }
  if (!records.length) return;
  if (event.kind === "reminder") {
    await jobs().bulkWrite(
      records.map((job) => ({
        updateOne: {
          filter: { _id: job._id },
          update: { $setOnInsert: job },
          upsert: true,
        },
      })),
    );
  } else await jobs().insertMany(records, { session });
}

// Capture only the fields that can publish an event, never documents or quiz answers.
export function publication(r: Room) {
  return {
    name: r.name,
    students: new Set(r.members.filter((m) => m.active).map((m) => m.id)),
    visible: new Set(
      [...r.lessons, ...r.quizzes, ...r.tasks]
        .filter((x) => !x.hidden && !x.draft)
        .map((x) => x.id),
    ),
    deadlines: new Map(r.tasks.map((t) => [t.id, t.due])),
    grades: new Map(
      r.tasks.flatMap((t) =>
        t.work.map((w) => [t.id + w.student, w.grade] as const),
      ),
    ),
    scored: new Map(
      r.attempts.map((a) => [a.student + a.quiz, a.score] as const),
    ),
    final: new Set(r.quizzes.filter((q) => q.final).map((q) => q.id)),
    rewards: new Set(r.rewards.map((x) => x.id)),
    claims: new Map(r.claims.map((x) => [x.id, x.status])),
  };
}
export function stampPublications(before: ReturnType<typeof publication>, room: Room, now = Date.now()) {
  for (const item of [...room.lessons,...room.tasks,...room.quizzes])
    if (!item.hidden && !item.draft && !before.visible.has(item.id)) item.publishedAt = now;
}
export async function classChanges(
  before: ReturnType<typeof publication>,
  r: Room,
  session: ClientSession,
) {
  const students = r.members.filter((m) => m.active).map((m) => m.id);
  const send = (
    kind: Exclude<Event["kind"], "message" | "badge">,
    item: string,
    ids = students,
    extra = {},
  ) => queuePush(ids, { kind, item, room: r.id, ...extra }, session);
  const updated = students.filter(
    (id) => r.name !== before.name || !before.students.has(id),
  );
  if (updated.length) await send("classUpdate", r.id, updated);
  for (const [kind, items] of [
    ["lesson", r.lessons],
    ["activity", r.tasks],
    ["quiz", r.quizzes],
  ] as const)
    for (const x of items)
      if (!x.hidden && !x.draft && !before.visible.has(x.id)) {
        if (kind === "quiz" && x.start && x.start <= Date.now())
          await send("available", x.id, students, { due: x.start });
        else await send(kind, x.id);
      }
  for (const t of r.tasks)
    if (!t.draft && !t.hidden) {
      if (before.visible.has(t.id) && before.deadlines.get(t.id) !== t.due)
        await send("deadline", t.id, students, { due: t.due });
      for (const w of t.work)
        if (w.grade != null && before.grades.get(t.id + w.student) !== w.grade)
          await send("grade", t.id, [w.student]);
    }
  for (const a of r.attempts)
    if (a.score != null && before.scored.get(a.student + a.quiz) !== a.score)
      await send("result", a.quiz, [a.student]);
  for (const q of r.quizzes)
    if (q.final && !before.final.has(q.id)) {
      const winners = new Set(
        r.ledger
          .filter((e) => e.ref === q.id && e.amount > 0)
          .map((e) => e.student),
      );
      if (winners.size) await send("merit", q.id, [...winners]);
    }
  for (const x of r.rewards)
    if (!before.rewards.has(x.id)) await send("reward", x.id);
  for (const x of r.claims)
    if (before.claims.get(x.id) !== x.status) {
      const owner = x.status === "pending" || x.status === "cancelled";
      await send(
        owner ? "request" : "claim",
        x.id,
        [owner ? r.owner : x.student],
        { status: x.status },
      );
    }
}
export async function reminders(now = Date.now()) {
  const { releasePosts } = await import("./posts.ts");
  await releasePosts(now);
  for await (const { data: r } of classes().find(
    {
      $or: [
        { "data.quizzes.start": { $gt: now - hour, $lte: now } },
        { "data.quizzes.end": { $gt: now, $lte: now + hour } },
      ],
    },
    {
      projection: {
        "data.id": 1,
        "data.members": 1,
        "data.quizzes.id": 1,
        "data.quizzes.start": 1,
        "data.quizzes.end": 1,
        "data.quizzes.hidden": 1,
        "data.quizzes.draft": 1,
        "data.attempts.student": 1,
        "data.attempts.quiz": 1,
        "data.attempts.score": 1,
      },
    },
  )) {
    for (const q of r.quizzes)
      if (!q.hidden && !q.draft && statusOf(q, now) === "Available") {
        const pending = r.members
          .filter(
            (m) =>
              m.active &&
              !r.attempts.some(
                (a) => a.student === m.id && a.quiz === q.id && a.score != null,
              ),
          )
          .map((m) => m.id);
        if (q.end <= now + hour)
          await queuePush(pending, {
            kind: "examReminder",
            room: r.id,
            item: q.id,
            due: q.end,
          });
        else if (q.start && q.start <= now && q.start > now - hour)
          await queuePush(pending, {
            kind: "available",
            room: r.id,
            item: q.id,
            due: q.start,
          });
      }
  }
  for await (const { data: r } of classes().find(
    {
      "data.tasks": { $elemMatch: { due: { $gt: now, $lte: now + hour } } },
    },
    {
      projection: {
        "data.id": 1,
        "data.members": 1,
        "data.tasks.id": 1,
        "data.tasks.due": 1,
        "data.tasks.end": 1,
        "data.tasks.start": 1,
        "data.tasks.draft": 1,
        "data.tasks.hidden": 1,
        "data.tasks.work.student": 1,
      },
    },
  )) {
    for (const t of r.tasks)
      if (
        t.due &&
        t.due > now &&
        t.due <= now + hour &&
        !t.hidden &&
        statusOf(t, now) === "Available"
      ) {
        const submitted = new Set(t.work.map((w) => w.student));
        await queuePush(
          r.members
            .filter((m) => m.active && !submitted.has(m.id))
            .map((m) => m.id),
          { kind: "reminder", room: r.id, item: t.id, due: t.due },
        );
      }
  }
}

async function historyMessages(rows: Notice[], user: Member) {
  const messages = rows.flatMap((r) =>
    r.event.kind === "message" ? [r.event] : [],
  );
  if (!messages.length || user.privacy?.messageNotifications === false) return;
  const peers = await members()
    .find(
      {
        id: { $in: messages.map((m) => m.sender) },
        ...activeAccount,
        blocked: { $ne: user.id },
      },
      { projection: { id: 1, name: 1 } },
    )
    .toArray();
  const records = await db()
    .collection("messages")
    .find(
      {
        $or: messages.map(({ sender, sequence }) => ({
          sender,
          sequence,
          thread: [user.id, sender].sort().join(":"),
        })),
      },
      { projection: { sender: 1, sequence: 1, text: 1 } },
    )
    .toArray();
  return {
    peers: new Map(peers.map((p) => [p.id, p])),
    records: new Map(records.map((m) => [m.sender + ":" + m.sequence, m])),
  };
}
async function content(
  event: Event,
  user: Member,
  rooms: Map<string, Room>,
  history?: Awaited<ReturnType<typeof historyMessages>>,
) {
  if (event.kind === "badge")
    return user.privacy?.messageNotifications === false ? null : {};
  if (event.kind === "message") {
    if (
      user.privacy?.messageNotifications === false ||
      user.blocked?.includes(event.sender)
    )
      return;
    const peer = history
      ? history.peers.get(event.sender)
      : await members().findOne(
          { id: event.sender, ...activeAccount, blocked: { $ne: user.id } },
          { projection: { name: 1 } },
        );
    const thread = [user.id, event.sender].sort().join(":");
    if (
      !peer ||
      (!history &&
        !(await db()
          .collection<{ _id: string }>("conversations")
          .findOne(
            {
              _id: thread,
              ["read." + user.id]: { $not: { $gte: event.sequence } },
            },
            { projection: { _id: 1 } },
          )))
    )
      return;
    const message = history
      ? history.records.get(event.sender + ":" + event.sequence)
      : await db()
          .collection("messages")
          .findOne(
            { thread, sender: event.sender, sequence: event.sequence },
            { projection: { text: 1 } },
          );
    if (!message) return;
    return {
      title: user.privacy?.previews ? peer.name : "New message",
      body: user.privacy?.previews
        ? String(message.text).slice(0, 160)
        : "Open Cogni to read your message.",
      url: "/conversation?id=" + event.sender,
    };
  }
  if (user.privacy?.classNotifications === false ||
      ["admin", "announcement"].includes(event.kind)) return;
  const r = rooms.get(event.room);
  if (
    !r ||
    (event.kind === "postReply" && user.id === r.owner ? false : event.kind === "request"
      ? user.id !== r.owner
      : !r.members.some((m) => m.active && m.id === user.id))
  )
    return;
  const { item, kind } = event;
  const link = (path: string) =>
    "/" + path + "?roomId=" + r.id + "&item=" + item;
  if(kind==="post"||kind==="postReply")return {
    title:r.name,body:kind==="post"?"New class post":"New comment in your class discussion",
    url:(r.owner===user.id?"/teaching-class":"/classroom")+"?roomId="+r.id+"&view=posts"
  };
  if (kind === "classUpdate")
    return {
      title: "Class updated",
      body: r.name,
      url: "/classroom?roomId=" + r.id,
    };
  if (kind === "examReminder" || kind === "available") {
    const quiz = r.quizzes.find((q) => q.id === item);
    if (
      !quiz ||
      quiz.hidden ||
      quiz.draft ||
      statusOf(quiz) !== "Available" ||
      event.due !== (kind === "available" ? quiz.start : quiz.end)
    )
      return;
    return {
      title:
        kind === "available"
          ? "Assessment available"
          : "Assessment due within an hour",
      body: quiz.title,
      url: link("quiz"),
    };
  }
  if (kind === "request" || kind === "claim") {
    const claim = r.claims.find(
      (c) => c.id === item && c.status === event.status,
    );
    if (!claim || (kind === "claim" && claim.student !== user.id)) return;
    return {
      title:
        kind === "request" && claim.status === "pending"
          ? "New reward request"
          : "Reward request " + claim.status,
      body: r.name,
      url:
        kind === "request"
          ? "/teaching-class?roomId=" + r.id + "&section=Rewards&target=" + item
          : link("class-rewards") + "&view=History",
    };
  }
  if (kind === "reward") {
    const x = r.rewards.find((x) => x.id === item);
    if (x)
      return {
        title: "New reward in " + r.name,
        body: x.title,
        url: link("reward-details"),
      };
    return;
  }
  const task = r.tasks.find((x) => x.id === item);
  const x =
    task ??
    r.lessons.find((x) => x.id === item) ??
    r.quizzes.find((x) => x.id === item);
  if (!x || x.draft || x.hidden) return;
  if (kind === "deadline" || kind === "reminder") {
    if (!task || task.due !== event.due) return;
    if (
      kind === "reminder" &&
      (!task.due ||
        task.due <= Date.now() ||
        statusOf(task) !== "Available" ||
        task.work.some((w) => w.student === user.id))
    )
      return;
    return {
      title:
        kind === "reminder"
          ? "Assignment due within an hour"
          : "Assignment deadline updated",
      body: x.title,
      url: link("activity"),
    };
  }
  if (kind === "merit" || kind === "result" || kind === "grade")
    return {
      title: kind === "merit" ? "Merit points updated" : "Grade updated",
      body: r.name,
      url: link(task ? "activity" : "quiz"),
    };
  return {
    title: "New " + kind + " in " + r.name,
    body: x.title,
    url: link(kind),
  };
}

async function unread(user: Member) {
  const rows = await db()
    .collection("conversations")
    .find(
      { participants: user.id, ["unread." + user.id]: { $gt: 0 } },
      { projection: { unread: 1, participants: 1 } },
    )
    .toArray();
  if (!rows.length) return 0;
  const ids = rows.flatMap((r) =>
    r.participants.filter(
      (id: string) => id !== user.id && !user.blocked?.includes(id),
    ),
  );
  const peers = new Set(
    await members().distinct("id", {
      id: { $in: ids },
      ...activeAccount,
      blocked: { $ne: user.id },
    }),
  );
  return rows.reduce(
    (n, r) =>
      n +
      (r.participants.some((id: string) => peers.has(id))
        ? r.unread[user.id]
        : 0),
    0,
  );
}
async function payload(job: Job, member: Member, rooms: Map<string, Room>) {
  const { user, token, event } = job;
  const data = await content(event, member, rooms);
  if (!data) return;
  const badge = await unread(member);
  if (!("url" in data)) return { to: token, badge };
  return {
    to: token,
    badge,
    title: data.title?.slice(0, 100),
    body: data.body?.slice(0, 200),
    sound: "default",
    channelId: "default",
    data: { url: data.url, userId: user, eventId: job.notice ?? job._id },
    ttl:
      event.kind === "reminder"
        ? Math.max(1, Math.floor((event.due! - Date.now()) / 1000))
        : 3600,
  };
}

type Result = {
  status: "ok" | "error";
  id?: string;
  details?: { error?: string };
};
async function expo(route: string, body: unknown) {
  const response = await fetch("https://exp.host/--/api/v2/push/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.EXPO_ACCESS_TOKEN
        ? { Authorization: "Bearer " + process.env.EXPO_ACCESS_TOKEN }
        : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    console.warn("Expo push request failed", route, response.status);
    if (
      response.status < 500 &&
      response.status !== 429 &&
      response.status !== 408
    )
      return null;
    throw Error("Expo unavailable");
  }
  return (await response.json()).data;
}
async function finish(job: Job, result?: Result | null) {
  const key = { _id: job._id, lease: job.lease };
  const error = result?.details?.error;
  if (result?.status === "ok" && !job.ticket && result.id) {
    await jobs().updateOne(key, {
      $set: {
        ticket: result.id,
        runAt: new Date(Date.now() + 15 * 60000),
        tries: 0,
      },
    });
    return;
  }
  if (error === "DeviceNotRegistered") {
    await sessions().updateMany(
      { user: job.user, pushToken: job.token },
      detach,
    );
    await members().updateOne(
      { id: job.user },
      { $pull: { pushTokens: job.token } },
    );
  } else if (
    result === undefined ||
    error === "MessageRateExceeded" ||
    error === "ExpoServerError" ||
    error === "ServiceUnavailable" ||
    error === "InternalServerError" ||
    (result?.status === "ok" && !job.ticket)
  ) {
    if (job.tries < (job.ticket ? 22 : 6)) {
      // No receipt yet or failed polling: retain the ticket. Only a confirmed
      // transient failure authorizes sending again.
      const delay =
        job.ticket && !result ? hour : Math.min(hour, 15000 * 2 ** job.tries);
      await jobs().updateOne(key, {
        $set: { runAt: new Date(Date.now() + delay) },
        $inc: { tries: 1 },
        ...(job.ticket && result ? { $unset: { ticket: "" as const } } : {}),
      });
      return;
    }
    console.warn("Expo push retry limit reached");
  } else if (result?.status === "error")
    console.warn("Expo push rejected", error ?? "unknown");
  // Retain the reminder key through the deadline, including across restarts.
  if (job.event.kind === "reminder")
    await jobs().updateOne(key, { $set: { runAt: job.expires } });
  else await jobs().deleteOne(key);
}
export async function processPushJobs() {
  const lease = randomUUID(),
    now = new Date();
  const ids = await jobs()
    .find(
      { runAt: { $lte: now }, expires: { $gt: now } },
      { projection: { _id: 1 } },
    )
    .sort({ runAt: 1 })
    .limit(100)
    .toArray();
  if (!ids.length) return;
  const filter = { _id: { $in: ids.map((j) => j._id) }, runAt: { $lte: now } };
  await jobs().updateMany(filter, {
    $set: { lease, runAt: new Date(+now + 120000) },
  });
  const batch = await jobs().find({ _id: filter._id, lease }).toArray();
  const checks = batch.filter((j) => j.ticket);
  const sends = batch.filter((j) => !j.ticket);
  if (checks.length) {
    const data: Record<string, Result> | null | undefined = await expo(
      "getReceipts",
      { ids: checks.map((j) => j.ticket) },
    ).catch(() => undefined);
    await Promise.all(
      checks.map((j) => finish(j, data === null ? null : data?.[j.ticket!])),
    );
  }
  if (!sends.length) return;
  // Resolve each classroom and account once per batch. Do not pull lesson
  // documents, assessment questions or submitted answers into the worker.
  const idsToSend = [...new Set(sends.map((job) => job.user))];
  const tokens = await devices(idsToSend);
  const users = new Map(
    (
      await members()
        .find(
          { id: { $in: idsToSend }, ...activeAccount },
          { projection: { id: 1, teacher: 1, privacy: 1, blocked: 1 } },
        )
        .toArray()
    ).map((member) => [member.id, member]),
  );
  const rooms = await loadRooms(sends);
  const messages = await Promise.all(
    sends.map((job) => {
      const member = users.get(job.user);
      if (member && tokens.get(job.user)?.has(job.token))
        return payload(job, member, rooms);
    }),
  );
  const ready: Job[] = [];
  const outgoing: typeof messages = [];
  await Promise.all(
    sends.map(async (job, i) => {
      const message = messages[i];
      if (!message) return;
      if (!/^(web|fcm):/.test(job.token)) {
        ready.push(job);
        outgoing.push(message);
        return;
      }
      if (!message.data?.url || !message.title) return finish(job, null);
      const subscription = job.token.startsWith("web:")
        ? (
            await sessions().findOne({
              user: job.user,
              pushToken: job.token,
              end: { $gt: new Date() },
            })
          )?.webSubscription
        : undefined;
      const result = await sendDirect(
        job.token,
        subscription,
        {
          title: message.title,
          body: message.body ?? "",
          ...message.data,
          url: message.data.url,
          web: webRoute(message.data.url, users.get(job.user)?.teacher),
        },
        message.ttl!,
      );
      await finish(
        job,
        result === "retry"
          ? undefined
          : result === "invalid"
            ? { status: "error", details: { error: "DeviceNotRegistered" } }
            : null,
      );
    }),
  );
  await Promise.all(
    sends.filter((_, i) => !messages[i]).map((j) => finish(j, null)),
  );
  if (!ready.length) return;
  const data: Result[] | undefined | null = await expo(
    "send",
    outgoing.filter(Boolean),
  ).catch(() => undefined);
  await Promise.all(
    ready.map((j, i) => finish(j, data === null ? null : data?.[i])),
  );
}

export function startPushWorker() {
  let running = false,
    nextReminder = 0;
  async function tick() {
    if (running) return;
    running = true;
    try {
      await processPushJobs();
      if (Date.now() >= nextReminder) {
        nextReminder = Date.now() + 60000;
        await reminders();
      }
    } catch {
      console.warn("Push worker will retry");
    } finally {
      running = false;
    }
  }
  let current = tick();
  const timer = setInterval(() => {
    if (!running) current = tick();
  }, 2000);
  return () => {
    clearInterval(timer);
    return current;
  };
}

async function loadRooms(sends: { event: Event }[]) {
  const roomIds = [
    ...new Set(
      sends.flatMap(({ event }) => ("room" in event ? [event.room] : [])),
    ),
  ];
  const rooms = new Map<string, Room>();
  if (roomIds.length)
    for await (const { data } of classes().find(
      { "data.id": { $in: roomIds } },
      {
        projection: {
          "data.id": 1,
          "data.name": 1,
          "data.owner": 1,
          "data.members": 1,
          "data.lessons.id": 1,
          "data.lessons.title": 1,
          "data.lessons.draft": 1,
          "data.lessons.hidden": 1,
          "data.quizzes.id": 1,
          "data.quizzes.start": 1,
          "data.quizzes.end": 1,
          "data.quizzes.title": 1,
          "data.quizzes.draft": 1,
          "data.quizzes.hidden": 1,
          "data.tasks.id": 1,
          "data.tasks.title": 1,
          "data.tasks.due": 1,
          "data.tasks.start": 1,
          "data.tasks.end": 1,
          "data.tasks.draft": 1,
          "data.tasks.hidden": 1,
          "data.tasks.work.student": 1,
          "data.claims.id": 1,
          "data.claims.student": 1,
          "data.claims.status": 1,
          "data.rewards": 1,
        },
      },
    ))
      rooms.set(data.id, data);
  return rooms;
}
function webRoute(url: string, teacher = false) {
  const u = new URL(url, "https://internal.invalid");
  const item = u.searchParams.get("item"),
    room = u.searchParams.get("roomId");
  const query = "?class=" + room + "&item=" + item;
  if(room&&u.searchParams.get("view")==="posts")return "/classes/"+room+"?view=posts";
  switch (u.pathname) {
    case "/conversation":
      return "/messages?peer=" + u.searchParams.get("id");
    case "/lesson":
      return "/lessons/" + item;
    case "/quiz":
      return "/assessments" + query;
    case "/activity":
      return "/activities" + query;
    case "/classroom":
      return "/classes/" + room;
    case "/class-rewards":
      return "/rewards?class=" + room + "&view=History&claim=" + item;
    case "/reward-details":
      return "/rewards" + query;
    case "/teaching-class":
      return (
        "/rewards?class=" + room + "&claim=" + u.searchParams.get("target")
      );
    default:
      return (
        (teacher ? "/dashboard" : "/student/dashboard") + "?notifications=1"
      );
  }
}
export function notificationRoutes(api: Router) {
  api.get("/notifications/config", (_req, res) =>
    res.json({ fcm: !!process.env.FCM_PROJECT_ID }),
  );
  // Retired events may remain until the notification TTL expires.
  const currentEvents = { "event.kind": { $nin: ["admin", "announcement"] } };
  api.get("/notifications", async (req, res) => {
    const user: Member = res.locals.user;
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(500)
      .default(50)
      .parse(req.query.limit);
    const status = z.enum(["All", "Read", "Unread"]).default("All").parse(req.query.status);
    const rows = await notices()
      .find({
        user: user.id,
        expires: { $gt: new Date() },
        ...currentEvents,
        ...(status !== "All" && { read: status === "Read" }),
      })
      .sort({ created: -1, _id: -1 })
      .limit(limit + 1)
      .toArray();
    const more = rows.length > limit;
    if (more) rows.pop();
    const filter = {
      user: user.id,
      read: false,
      expires: { $gt: new Date() },
      "event.kind": { $nin: [...currentEvents["event.kind"].$nin,
        ...(user.privacy?.messageNotifications === false ? ["message"] : [])] },
      ...(user.privacy?.classNotifications === false && {
        "event.room": { $exists: false },
      }),
    };
    const [rooms, history, count] = await Promise.all([
      loadRooms(rows),
      historyMessages(rows, user),
      notices().countDocuments(filter),
    ]);
    const items = await Promise.all(
      rows.map(async (row) => {
        const data = await content(row.event, user, rooms, history);
        if (!data?.url) return;
        return {
          ...data,
          web: webRoute(data.url, user.teacher),
          id: row._id,
          time: +row.created,
          read: row.read,
        };
      }),
    );
    const obsolete = rows
      .filter((row, i) => !items[i] && !row.read)
      .map((row) => row._id);
    if (obsolete.length)
      await notices().updateMany(
        { user: user.id, _id: { $in: obsolete } },
        { $set: { read: true } },
      );
    const unread = more || status === "Read"
      ? Math.max(0, count - obsolete.length)
      : items.filter((i) => i && !i.read).length;
    res.set("Cache-Control", "private,no-store").json({
      unread,
      items: items.filter(Boolean),
      more: more && limit < 500,
      sound: user.privacy?.notificationSound !== false,
      haptics: user.privacy?.notificationHaptics !== false,
      vapid: webKeys()?.publicKey,
      fcm: !!process.env.FCM_PROJECT_ID,
    });
  });
  api.post("/notifications/read", async (req, res) => {
    if (req.body?.through) {
      const time = z.number().int().positive().parse(req.body.through);
      await notices().updateMany(
        {
          user: res.locals.user.id,
          read: false,
          created: { $lte: new Date(Math.min(Date.now(), time)) },
        },
        { $set: { read: true } },
      );
      return res.json({ ok: true });
    }
    const { ids } = z
      .object({ ids: z.array(z.string().min(1).max(64)).min(1).max(500) })
      .parse(req.body);
    await notices().updateMany(
      { user: res.locals.user.id, _id: { $in: ids }, read: false },
      { $set: { read: true } },
    );
    res.json({ ok: true });
  });
  api.post("/notifications/web", async (req, res) => {
    check(webKeys(), "Browser push is not configured.");
    const webSubscription = webSchema.parse(req.body);
    const pushToken =
      "web:" +
      createHash("sha256").update(webSubscription.endpoint).digest("hex");
    const sid = res.locals.sid;
    await sessions().updateMany({ sid: { $ne: sid }, pushToken }, detach);
    const result = await sessions().updateOne(
      { sid, user: res.locals.user.id, end: { $gt: new Date() } },
      { $set: { pushToken, webSubscription } },
    );
    check(result.matchedCount);
    res.json({ ok: true });
  });
}
