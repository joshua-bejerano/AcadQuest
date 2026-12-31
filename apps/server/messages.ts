import { EventEmitter } from "node:events";
import { createHash } from "node:crypto";
import type { Router } from "express";
import { Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { rateLimit, MemoryStore, type Options } from "express-rate-limit";
import mongoose from "mongoose";
import { z } from "zod";
import type {
  DirectMessage,
  Conversation,
} from "../../packages/shared/community.ts";
import {
  members,classes,
  person,
  type Member,
  publicFields,
  activeAccount,
} from "./community.ts";
import { check, Invalid } from "./domain.ts";
import { notices,queuePush } from "./push.ts";

type Thread = {
  _id: string;
  participants: string[];
  latest?: DirectMessage;
  receipts?: Record<string, number>;
  delivered?: Record<string, number>;
  read: Record<string, number>;
  unread: Record<string, number>;
};
const threads = () =>
  mongoose.connection.db!.collection<Thread>("conversations");
const messages = () =>
  mongoose.connection.db!.collection<DirectMessage & { thread: string }>(
    "messages",
  );
const events = new EventEmitter();
const key = (a: string, b: string) => [a, b].sort().join(":");

const room = (id: string) => "user:" + id;
let io: Server | undefined;
function notify(id: string) {
  events.emit(id);
  io?.to(room(id)).emit("sync");
}
function relay(body:object){
 if(!process.env.COGNI_SERVICE||process.env.COGNI_SERVICE==="messaging")return;
 void fetch(new URL("/internal/events",process.env.MESSAGING_URL||"http://127.0.0.1:4105"),{
 method:"POST",redirect:"error",signal:AbortSignal.timeout(2500),headers:{"Content-Type":"application/json","x-cogni-service":process.env.SERVICE_SECRET!},body:JSON.stringify(body)
 }).then(r=>{if(!r.ok)throw Error();return r.body?.cancel()}).catch(()=>console.warn("Messaging event unavailable"))
}
export async function postsChanged(id:string){
 if(!io)return relay({type:"posts",id});
 const r=await classes().findOne({"data.id":id},{projection:{"data.members":1,"data.owner":1}});
 if(r)io.to([r.data.owner,...r.data.members.filter(m=>m.active).map(m=>m.id)].map(room)).emit("posts",id);
}
export function revoke(sid: string) {
  relay({type:"session",sid});
  io?.in("session:" + sid).disconnectSockets(true);
}
export function revokeAccount(id: string, except?: string) {
 relay({type:"account",id,except});
  const target = io?.in(room(id));
  (except ? target?.except("session:" + except) : target)?.disconnectSockets(
    true,
  );
}
export function changed(id: string, peer?: string, visible?: boolean) {
 relay({type:"profile",id,peer,visible});
  if (visible !== undefined && io) {
    for (const socket of io.sockets.sockets.values())
      if (socket.data.id === id) socket.data.visible = visible;
  }
  notify(id);
  if (peer) {
    io?.in(key(id, peer)).socketsLeave(key(id, peer));
    notify(peer);
    return;
  }
  void threads()
    .distinct("participants", { participants: id })
    .then((ids) => {
      for (const other of ids) if (other !== id) notify(other);
    })
    .catch(() => {
      /* REST sync will reconcile after reconnect. */
    });
}
function presence(peer: Member) {
  return {
    ...person(peer),
    online: !!(
      peer.privacy?.online && io?.sockets.adapter.rooms.get(room(peer.id))?.size
    ),
  };
}
function receipts(row: Thread | null, peer: Member) {
  return {
    readThrough:
      peer.privacy?.readReceipts === false
        ? 0
        : (row?.receipts?.[peer.id] ?? row?.read[peer.id] ?? 0),
    deliveredThrough: row?.delivered?.[peer.id] ?? row?.read[peer.id] ?? 0,
  };
}
const peerFields = {
  ...publicFields,
  "privacy.readReceipts": 1,
  "privacy.online": 1,
  "privacy.previews": 1,
  "privacy.messageNotifications": 1,
};
async function participant(
  viewer: Member,
  id: string,
  session?: mongoose.ClientSession,
) {
  check(
    viewer.id !== id && !viewer.blocked?.includes(id),
    "Conversation unavailable.",
  );
  const peer = await members().findOne(
    { id, ...activeAccount, blocked: { $ne: viewer.id } },
    { projection: peerFields, session },
  );
  check(peer, "Conversation unavailable.");
  return peer;
}
async function inbox(viewer: Member) {
  const rows = await threads()
    .find({ participants: viewer.id, latest: { $exists: true } })
    .sort({ "latest.time": -1 })
    .toArray();
  const ids = rows.flatMap((row) =>
    row.participants.filter(
      (id) => id !== viewer.id && !viewer.blocked?.includes(id),
    ),
  );
  const peers = new Map(
    (
      await members()
        .find(
          { id: { $in: ids }, ...activeAccount, blocked: { $ne: viewer.id } },
          { projection: peerFields },
        )
        .toArray()
    ).map((p) => [p.id, p]),
  );
  const items: Conversation[] = [];
  for (const row of rows) {
    const peer = peers.get(row.participants.find((id) => id !== viewer.id)!);
    if (peer && row.latest)
      items.push({
        peer: presence(peer),
        latest: row.latest,
        unread: row.unread[viewer.id] ?? 0,
        ...receipts(row, peer),
        acknowledge:
          (row.delivered?.[viewer.id] ?? 0) < row.latest.sequence &&
          !!row.unread[viewer.id],
      });
  }
  return {
    items,
    revision: createHash("sha256").update(JSON.stringify(items)).digest("hex"),
  };
}
const inputSchema = z
  .object({ id: z.uuid(), text: z.string().trim().min(1).max(4000) })
  .strict();
const sends = new MemoryStore();
sends.init({ windowMs: 60000 } as Options);
const slow = "Sending too quickly. Try again in a minute.";
async function send(viewer: Member, id: string, body: unknown) {
  if ((await sends.increment(viewer.id)).totalHits > 30)
    throw new Invalid(slow);
  const input = inputSchema.parse(body);
  const thread = key(viewer.id, id);
  const write = () =>
    mongoose.connection.transaction(async (session) => {
      const peer = await participant(viewer, id, session);
      const prior = await messages().findOne(
        { thread, id: input.id, sender: viewer.id },
        { session, projection: { thread: 0, _id: 0 } },
      );
      if (prior) {
        check(prior.text === input.text, "Message ID already used.");
        return { message: prior };
      }
      // Serialize sends with blocks and deletion for both accounts.
      const row = await threads().findOne({ _id: thread }, { session });
      const lock = await members().updateMany(
        {
          id: { $in: [viewer.id, id] },
          blocked: { $nin: [viewer.id, id] },
          ...activeAccount,
        },
        { $currentDate: { lastMessageAt: true } },
        { session },
      );
      check(lock.matchedCount === 2);
      const message: DirectMessage = {
        ...input,
        time: Math.max(Date.now(), row?.latest?.time ?? 0),
        sender: viewer.id,
        sequence: (row?.latest?.sequence ?? 0) + 1,
      };
      if (row)
        await threads().updateOne(
          { _id: thread },
          { $set: { latest: message }, $inc: { ["unread." + id]: 1 } },
          { session },
        );
      else
        await threads().insertOne(
          {
            _id: thread,
            participants: [viewer.id, id],
            latest: message,
            unread: { [id]: 1 },
            read: {},
          },
          { session },
        );
      await messages().insertOne({ ...message, thread }, { session });
      if (peer.privacy?.messageNotifications !== false)
        await queuePush(
          [id],
          { kind: "message", sender: viewer.id, sequence: message.sequence },
          session,
        );
      return { message, peer };
    });
  const { message, peer } = await write().catch((error) => {
    // Simultaneous first sends can race the unique conversation key.
    if (error.code === 11000) return write();
    throw error;
  });

  if (peer) {
    notify(id);
    notify(viewer.id);
  }
  return message;
}
export function attach(
  server: HttpServer,
  authenticate: (
    token: string,
  ) => Promise<{ user: Member; sid: string; exp: number } | undefined>,
  origins: Set<string>,
) {
  const live = (io = new Server(server, {
    serveClient: false,
    maxHttpBufferSize: 32768,
    cors: { origin: [...origins] },
    allowRequest: (req, done) => {
      if (process.env.COGNI_SERVICE && req.headers["x-cogni-service"]!==process.env.SERVICE_SECRET) return done("Forbidden",false);
      const origin = req.headers.origin;
      done(
        null,
        !origin ||
          origins.has(origin) ||
          (process.env.NODE_ENV!=="production" && origin === "http://" + req.headers.host),
      );
    },
  }));
  // Observe only committed writes, including those made by other services.
  const stream=notices().watch([{$match:{operationType:{$in:["insert","update"]}}}],{fullDocument:"updateLookup"});
  stream.on("change",change=>{
    if("fullDocument" in change&&change.fullDocument)live.to(room(change.fullDocument.user)).emit("notices");
  });
  stream.on("error",()=>console.warn("Notification stream unavailable. Clients will resync over HTTP."));
  server.once("close",()=>void stream.close().catch(()=>{}));
  live.use(async (socket, next) => {
    try {
      const auth = await authenticate(socket.handshake.auth.token);
      if (auth) {
        socket.data = {
          id: auth.user.id,
          sid: auth.sid,
          exp: auth.exp,
          visible: auth.user.privacy?.online,
        };
        return next();
      }
    } catch {
      /* Reject without disclosing session information. */
    }
    next(new Error("Sign in again"));
  });
  live.on("connection", (socket) => {
    const { id, sid, exp } = socket.data;
    void socket.join([room(id), "session:" + sid]);
    if (socket.data.visible) changed(id);
    const expiry = setTimeout(
      () => socket.disconnect(true),
      Math.max(1, exp * 1000 - Date.now()),
    );
    socket.on("disconnect", () => {
      clearTimeout(expiry);
      if (socket.data.visible) changed(id);
    });
    let active = "",
      lastTyping = 0,
      requests = 0,
      start = Date.now(),
      generation = 0;
    socket.onAny(async (event, payload, callback) => {
      const ack = typeof callback === "function" ? callback : () => {};
      try {
        if (Date.now() - start >= 60000) {
          requests = 0;
          start = Date.now();
        }
        if (++requests > 180) return ack({ error: slow });
        if (event === "leave" || event === "join") {
          generation++;
          if (active) void socket.leave(active);
          active = "";
          if (event === "leave") return;
        }
        const turn = generation;
        if (event === "typing") {
          if (!active || Date.now() - lastTyping < 900) return;
          lastTyping = Date.now();
        }
        const peerId = z.uuid().parse(payload?.peer);
        const auth = await authenticate(socket.handshake.auth.token);
        if (!auth || auth.user.id !== id) {
          socket.disconnect(true);
          return;
        }
        if (event === "message") {
          const message = await send(auth.user, peerId, payload.message);
          return ack({ message });
        }
        const thread = key(id, peerId);
        await participant(auth.user, peerId);
        if (event === "join") {
          check(
            await threads().findOne(
              { _id: thread, participants: { $all: [id, peerId] } },
              { projection: { _id: 1 } },
            ),
          );
          if (turn !== generation || !socket.connected) return;
          active = thread;
          await socket.join(thread);
          return ack({ ok: true });
        }
        if (event === "typing" && active === thread && socket.rooms.has(thread))
          socket.to(thread).except(room(id)).emit("typing", id);
      } catch (e) {
        ack({
          error:
            e instanceof Invalid
              ? e.message
              : "Could not complete this action. Try again.",
        });
      }
    });
  });
  return live;
}
export async function messaging(api: Router) {
  await Promise.all([
    threads().createIndex({ participants: 1, "latest.time": -1 }),
    messages().createIndex({ thread: 1, sequence: -1 }, { unique: true }),
    messages().createIndex({ thread: 1, sender: 1, id: 1 }, { unique: true }),
  ]);
  // Authenticated long polling. Wake immediately after commit, and reconcile on
  // timeout for changes made on other instances. Never send private data on wake.
  api.get("/conversations", async (req, res) => {
    const viewer: Member = res.locals.user;
    res.set("Cache-Control", "private, no-store");
    const since = z.string().max(64).optional().parse(req.query.since);
    if (!since) return res.json(await inbox(viewer));
    let timer: ReturnType<typeof setTimeout>;
    const close = () => {
      clearTimeout(timer);
      events.off(viewer.id, wake);
    };
    const wake = () => {
      close();
      if (!res.destroyed && !res.headersSent) res.json({ refresh: true });
    };
    events.once(viewer.id, wake);
    res.once("close", close);
    timer = setTimeout(wake, 24000);
    try {
      const snapshot = await inbox(viewer);
      if (snapshot.revision !== since && !res.headersSent && !res.destroyed) {
        close();
        res.json(snapshot);
      }
    } catch (error) {
      close();
      if (!res.headersSent) throw error;
    }
  });
  api.post(
    "/conversations/:id",
    rateLimit({
      limit: 60,
      windowMs: 60000,
      keyGenerator: (_req, res) => res.locals.user.id,
    }),
    async (req, res) => {
      const viewer: Member = res.locals.user,
        id = z.uuid().parse(req.params.id);
      const thread = key(viewer.id, id);
      const open = () =>
        mongoose.connection.transaction(async (session) => {
          const peer = await participant(viewer, id, session);
          if (
            !(await threads().findOne(
              { _id: thread },
              { session, projection: { _id: 1 } },
            ))
          ) {
            const lock = await members().updateMany(
              {
                id: { $in: [viewer.id, id] },
                ...activeAccount,
                blocked: { $nin: [viewer.id, id] },
              },
              { $currentDate: { lastMessageAt: true } },
              { session },
            );
            check(lock.matchedCount === 2);
            await threads().insertOne(
              {
                _id: thread,
                participants: [viewer.id, id],
                read: {},
                unread: {},
              },
              { session },
            );
          }
          return presence(peer);
        });
      res.json({
        peer: await open().catch((e) => {
          if (e.code === 11000) return open();
          throw e;
        }),
      });
    },
  );
  api.post(
    "/delivered",
    rateLimit({
      limit: 120,
      windowMs: 60000,
      keyGenerator: (_req, res) => res.locals.user.id,
    }),
    async (req, res) => {
      const viewer: Member = res.locals.user;
      const batch = z
        .array(
          z.object({ peer: z.uuid(), sequence: z.number().int().positive() }),
        )
        .min(1)
        .max(100)
        .parse(req.body);
      const allowed = await members()
        .find(
          {
            id: { $in: batch.map((x) => x.peer) },
            ...activeAccount,
            blocked: { $ne: viewer.id },
          },
          { projection: { id: 1 } },
        )
        .toArray();
      await Promise.all(
        batch
          .filter(
            (x) =>
              !viewer.blocked?.includes(x.peer) &&
              allowed.some((p) => p.id === x.peer),
          )
          .map(async ({ peer, sequence }) => {
            const result = await threads().updateOne(
              {
                _id: key(viewer.id, peer),
                participants: viewer.id,
                "latest.sequence": { $gte: sequence },
              },
              { $max: { ["delivered." + viewer.id]: sequence } },
            );
            if (result.modifiedCount) notify(peer);
          }),
      );
      res.json({ ok: true });
    },
  );
  api.get("/messages/:id", async (req, res) => {
    const viewer: Member = res.locals.user;
    const id = z.uuid().parse(req.params.id);
    const peer = await participant(viewer, id);
    const before = z.coerce
      .number()
      .int()
      .positive()
      .optional()
      .parse(req.query.before);
    const thread = key(viewer.id, id);
    const [row, items] = await Promise.all([
      threads().findOne({
        _id: thread,
        participants: { $all: [viewer.id, id] },
      }),
      messages()
        .find(
          { thread, ...(before ? { sequence: { $lt: before } } : {}) },
          { projection: { thread: 0, _id: 0 } },
        )
        .sort({ sequence: -1 })
        .limit(31)
        .toArray(),
    ]);
    res.set("Cache-Control", "private, no-store").json({
      peer: presence(peer),
      items: row ? items.slice(0, 30) : [],
      more: !!row && items.length > 30,
      ...receipts(row, peer),
    });
  });
  api.post("/messages/:id/read", async (req, res) => {
    const viewer: Member = res.locals.user;
    const id = z.uuid().parse(req.params.id);
    const { sequence } = z
      .object({ sequence: z.number().int().positive() })
      .parse(req.body);
    const thread = key(viewer.id, id);
    const changed = await mongoose.connection.transaction(async (session) => {
      await participant(viewer, id, session);
      const row = await threads().findOne({ _id: thread }, { session });
      check(
        row?.latest &&
          row.participants.includes(viewer.id) &&
          row.participants.includes(id) &&
          sequence <= row.latest.sequence,
      );
      if ((row.read[viewer.id] ?? 0) >= sequence) return false;
      const unread = await messages().countDocuments(
        { thread, sender: id, sequence: { $gt: sequence } },
        { session },
      );
      await threads().updateOne(
        { _id: thread },
        {
          $set: {
            ["read." + viewer.id]: sequence,
            ["receipts." + viewer.id]:
              viewer.privacy?.readReceipts === false ? 0 : sequence,
            ["delivered." + viewer.id]: Math.max(
              row.delivered?.[viewer.id] ?? 0,
              sequence,
            ),
            ["unread." + viewer.id]: unread,
          },
        },
        { session },
      );
      await notices().updateMany({user:viewer.id,read:false,"event.sender":id,"event.sequence":{$lte:sequence}},{$set:{read:true}},{session});
      await queuePush([viewer.id], { kind: "badge" }, session);
      return true;
    });
    if (changed) {
      if (viewer.privacy?.readReceipts !== false) notify(id);
      notify(viewer.id);
    }
    res.json({ ok: true });
  });
  api.post("/messages/:id", async (req, res) => {
    try {
      res.json(
        await send(res.locals.user, z.uuid().parse(req.params.id), req.body),
      );
    } catch (error) {
      if (error instanceof Invalid && error.message === slow)
        return res.status(429).json({ error: slow });
      throw error;
    }
  });
}
