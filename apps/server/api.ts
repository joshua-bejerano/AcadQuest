import {faculty} from "./faculty.ts";
import {guard,worker} from "./services.ts";
import { validPhone } from "../../packages/shared/community.ts";
import { normalizePhoto, activeAccount, community, detailsSchema, populateMembers, type Member } from "./community.ts";
import { messaging, attach, changed, revoke, revokeAccount } from "./messages.ts";
import { deleteAccount } from "./accountDeletion.ts";
import { roomView } from "./roomView.ts";
import { academicZone, setAcademicZone } from "../../packages/shared/access.ts";
setAcademicZone(process.env.ACADEMIC_TIME_ZONE);
import { analytics } from "./analytics.ts";
import { banks } from "./banks.ts";
import { imports } from "./imports.ts";
import { portal } from "./portal.ts";
import {
  multipart,
  payload,
  saveMaterial,
  materialTarget,
  readMaterial,
  cleanupMaterials,
  retireMaterial,
} from "./material.ts";
import { download } from "./files.ts";
import { wordHtml } from "./word-html.ts";
import { lessonMime } from "../../packages/shared/documents.ts";
import multer from "multer";
import express from "express";
import { databaseUri, securityHeaders } from "./security.ts";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import {
  cooldown,
  digest,
  issueVerification,
  verificationMailer,
} from "./verification.ts";
import {
  sendOtp,sendLink,securityNotice,emailConfigured,type Purpose,
} from "./email.ts";
import { notificationRoutes, publication, classChanges, stampPublications, registerPush, unregisterPush, indexPush } from "./push.ts";
import { createHmac, randomInt, randomUUID, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { z } from "zod";
import { act, check, expire, Invalid } from "./domain.ts";
import { wordPreview } from "./office.ts";
import { pdfViewerHtml } from "./pdf-viewer.ts";
import { attendancePdf, attendanceWorkbook } from "./attendance.ts";
import type { Room } from "../../packages/shared/index.ts";
import { workspaceSearch, searchPageSize } from "../../packages/shared/search.ts";
const secret = z.string().min(32).parse(process.env.JWT_SECRET);
import {production,origin,allowedOrigins,isAllowedOrigin,apiOrigin} from "./origins.ts";
await mongoose.connect(databaseUri(z.string().parse(process.env.MONGO_URI), production), {
  ignoreUndefined: true,
}).catch(() => {
  throw Error("Database connection failed. Check MONGO_URI, network access and credentials.");
});
if (production) {
  const topology = await mongoose.connection.db!.command({ hello: 1 });
  if (!topology.setName && topology.msg !== "isdbgrid")
    throw Error(
      "Cogni requires MongoDB transactions. Use a replica set or sharded cluster.",
    );
}

type User = Member & {
  suspended?:boolean;
  email: string;
  password: string;
  links?: {mobileOtp?: { hash:string; nonce:string; expires:Date; resendAt:Date; attempts:number }} & Partial<Record<Intent, ReturnType<typeof issueVerification>["verification"] & {address?:string;password?:string}>>;
  verification?: ReturnType<typeof issueVerification>["verification"];
  appearance?: "system" | "light" | "dark";
};
// Legacy instructors may predate verification. Students must explicitly verify.
function verified(user: User) {
  return (
    !user.suspended && typeof user.teacher === "boolean" &&
    (!user.admin || user.teacher) &&
    (user.emailVerified === true ||
      (user.teacher && user.emailVerified === undefined))
  );
}
function retryDelay(user: User) {
  return Math.max(
    0,
    Math.ceil(
      ((user.verification?.resendAt.getTime() ?? 0) - Date.now()) / 1000,
    ),
  );
}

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
const deletionTokens = () =>
  mongoose.connection.db!.collection<{
    hash: string;
    user: string;
    expires: Date;
  }>("accountDeletionTokens");
await Promise.all([
  users().createIndex(
    { "verification.hash": 1 },
    { unique: true, sparse: true },
  ),
  ...["login","reset","email","password","delete"].map(p=>users().createIndex({["links."+p+".hash"]:1},{unique:true,sparse:true})),
  users().createIndex({ email: 1 }, { unique: true }),
  mongoose.connection
    .db!.collection("materials")
    .createIndex({ id: 1 }, { unique: true }),
  rooms().createIndex({ "data.code": 1 }, { unique: true }),
  rooms().createIndex({ "data.id": 1 }, { unique: true }),
  indexPush(),
  sessions().createIndex({ end: 1 }, { expireAfterSeconds: 0 }),
  deletionTokens().createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
]);
const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(10)
    .refine((p) => Buffer.byteLength(p) <= 72),
});
const phoneCredentials = credentials.pick({ password: true }).extend({
  phone: z.string().trim().max(32).refine(validPhone),
});
// Contact numbers are editable and can be shared. Never pick the first owner
// or use a phone as proof of identity. The existing password is still required.
async function phoneAccount(value: string) {
  const digits = value.replace(/\D/g, "");
  const pattern = new RegExp(
    "^[ ()-]*\\+?[ ()-]*" + digits.split("").join("[ ()-]*") + "[ ()-]*$",
  );
  const matches = await users()
    .find({ contactNumber: pattern, ...activeAccount })
    .limit(2)
    .toArray();
  return matches.length === 1 ? matches[0] : undefined;
}
// Use the same bcrypt cost for unknown and ambiguous identifiers.
const dummyHash = bcrypt.hash(randomUUID(), 12);
// Reserve one identity across restarts and competing service instances.
// Never promote an existing account based on its email.
const adminId = new mongoose.Types.ObjectId("acade0000000000000000002");
export async function initializeAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) return;
  const parsed = credentials.safeParse({ email, password });
  if (!parsed.success || !parsed.data.password.trim())
    throw Error("Check ADMIN_EMAIL and ADMIN_PASSWORD.");
  const existing = await users().findOne({ _id: adminId });
  if (!existing) {
    const hash = await bcrypt.hash(parsed.data.password, 12);
    try {
      await users().updateOne(
        { _id: adminId },
        {
          $setOnInsert: {
            id: randomUUID(),
            createdAt: new Date(),
            name: "Administrator",
            email: parsed.data.email,
            password: hash,
            teacher: true,
            admin: true,
          },
        },
        { upsert: true },
      );
    } catch {
      // Mongo duplicate-key errors can include the configured email.
      throw Error(
        "Cannot provision administrator. Check database access and email availability.",
      );
    }
  }
  const account = existing ?? (await users().findOne({ _id: adminId }));
  if (
    !account?.admin ||
    !account.teacher ||
    account.email !== parsed.data.email
  )
    throw Error(
      "Administrator configuration conflicts with the reserved account.",
    );
}
if(!worker||worker==="identity")await initializeAdmin();

// A fixed Mongo key makes competing first-account inserts mutually exclusive.
const setupId = new mongoose.Types.ObjectId("acade0000000000000000001");
async function setupOpen() {
  return !(await users().findOne(
    { $or: [{ teacher: true }, { _id: setupId }] },
    { projection: { _id: 1 } },
  ));
}
export async function prepareAccount(
  input: unknown,
  teacher: boolean,
): Promise<User> {
  const b = credentials
    .extend({ name: z.string().trim().min(1).max(100), ...detailsSchema.shape })
    .parse(input);
  return {
    ...b,
    createdAt: new Date(),
    id: randomUUID(),
    teacher,
    password: await bcrypt.hash(b.password, 12),
  };
}
// Trusted server provisioning only. Public registration always goes through enroll.
export async function register(input: unknown, teacher = false) {
  await insertAccount(
    { ...(await prepareAccount(input, teacher)), emailVerified: true },
    false,
  );
}
async function insertAccount(account: User, firstOnly: boolean) {
  const { teacher } = account;
  const first = teacher && (await setupOpen());
  if (firstOnly && !first) return false;
  await users().insertOne({
    ...(first ? { _id: setupId } : {}),
    ...account,
  });
  return true;
}
const setupClosed = {
  code: "SETUP_CLOSED",
  error: "Setup is closed. Sign in with the existing instructor account.",
};
const deliveryError = {
  code: "EMAIL_DELIVERY_FAILED",
  error: "We couldn’t send the verification email. Please try again later.",
};
const mailUnavailable = {
  code: "EMAIL_NOT_CONFIGURED",
  error:
    "Verification email is not configured. Contact your school administrator.",
};
async function enroll(input: unknown, teacher: boolean, res: express.Response) {
  const account = await prepareAccount(input, teacher);
  const { token, verification } = issueVerification(origin);
  let existing = await users().findOne({ email: account.email });
  const deliver = verificationMailer(origin);
  if (!deliver) return res.status(503).json(mailUnavailable);
  if (!existing) {
    try {
      if (
        !(await insertAccount(
          { ...account, emailVerified: false, verification },
          teacher,
        ))
      )
        return res.status(409).json(setupClosed);
    } catch (error) {
      if (
        !(error instanceof mongoose.mongo.MongoServerError) ||
        error.code !== 11000
      )
        throw error;
      // A competing registration may have won the unique email index.
      existing = await users().findOne({ email: account.email });
      if (!existing && teacher) return res.status(409).json(setupClosed);
      if (!existing) throw error;
    }
  }
  if (!existing) {
    const send=async()=>{
     if(await deliver(account.email,token))return true;
     await users().deleteOne({id:account.id,emailVerified:false,"verification.hash":verification.hash});
     return false;
    };
    if(!await send())return res.status(503).json(deliveryError);
  }
  res.status(teacher ? 201 : 200).json({ pending: true, retryAfter: cooldown });
}
export const app = express(),
  api = express.Router();
const pdfjsRoot = dirname(
  dirname(createRequire(import.meta.url).resolve("pdfjs-dist")),
);
securityHeaders(app, apiOrigin);
app.use(guard);
import {postsChanged} from "./messages.ts";
import {discussion, removePosts} from "./posts.ts";
if(worker==="messaging")app.post("/internal/events",express.json({limit:"2kb"}),async(req,res)=>{
 const event=z.discriminatedUnion("type",[
 z.object({type:z.literal("posts"),id:z.string().min(1).max(100)}),
 z.object({type:z.literal("profile"),id:z.uuid(),peer:z.uuid().optional(),visible:z.boolean().optional()}),
 z.object({type:z.literal("session"),sid:z.uuid()}),
 z.object({type:z.literal("account"),id:z.uuid(),except:z.uuid().optional()})
 ]).parse(req.body);
 if(event.type==="posts")await postsChanged(event.id);
 else if(event.type==="profile")changed(event.id,event.peer,event.visible);
 else if(event.type==="session")revoke(event.sid);
 else revokeAccount(event.id,event.except);
 res.sendStatus(204);
});
if (worker||process.env.RENDER === "true") app.set("trust proxy", 1);
app.get("/healthz", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  if (mongoose.connection.readyState !== 1) return res.sendStatus(503);
  try {
    await mongoose.connection.db!.command({ ping: 1 }, { timeoutMS: 2000 });
    res.sendStatus(200);
  } catch {
    res.sendStatus(503);
  }
});
api.use(
  cors({
    origin: (requestOrigin, callback) =>
      callback(
        null,
        isAllowedOrigin(requestOrigin) ? requestOrigin : false,
      ),
    credentials: true,
    exposedHeaders: ["X-Academic-Zone"],
  }),
  (_req, res, next) => {
    res.set("X-Academic-Zone", academicZone);
    res.set("Cache-Control", "no-store");
    next();
  },
);
app.use("/api/v1", api);
const reads = rateLimit({ limit: 600, windowMs: 60000 });
const writes = rateLimit({ limit: 240, windowMs: 60000 });
api.use(
  (req, res, next) =>
    (req.method === "GET" || req.path === "/refresh/session" ? reads : writes)(
      req,
      res,
      next,
    ),
  (req, res, next) => {
    const pdfjsAsset =
      ["GET", "HEAD"].includes(req.method) && req.path.startsWith("/pdfjs/");
    const ticketedDocument =
      req.method === "GET" &&
      req.path.startsWith("/material/") &&
      (req.query.viewer === "pdfjs" ||
        req.query.inline === "1" ||
        req.query.view === "html");
    const crossOriginRead = pdfjsAsset || ticketedDocument;
    if (
      req.headers.origin &&
      !isAllowedOrigin(req.headers.origin) &&
      !crossOriginRead
    )
      return res.status(403).json({
        code: "ORIGIN_FORBIDDEN",
        error: "This web origin is not authorized. Check WEB_ORIGIN.",
      });
    if (
      req.headers.origin &&
      !isAllowedOrigin(req.headers.origin) &&
      crossOriginRead
    ) {
      res.set("Access-Control-Allow-Origin", "*");
      res.set("Cross-Origin-Resource-Policy", "cross-origin");
    }
    next();
  },
);
// Check the origin and request budget before parsing untrusted bodies.
api.use(express.json({ limit: "1mb" }));
api.get("/pdfjs/viewer.mjs", (_req, res) =>
  res.sendFile(join(import.meta.dirname, "viewer.mjs")),
);
for (const asset of ["pdf.mjs", "pdf.worker.mjs"] as const) {
  api.get("/pdfjs/" + asset, (_req, res, next) => {
    res.sendFile(join(pdfjsRoot, "build", asset), (error) => {
      if (error) next(error);
    });
  });
}
for (const directory of ["cmaps", "standard_fonts"] as const) {
  api.use(
    "/pdfjs/" + directory,
    express.static(join(pdfjsRoot, directory), {
      dotfiles: "deny",
      fallthrough: false,
      index: false,
    }),
  );
}
// The session discovery response and the write endpoint share the same policy.
function localSetup(req: express.Request) {
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
  return !(
    production ||
    !/^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(
      process.env.MONGO_URI || "",
    ) ||
    !loopback.includes(req.socket.remoteAddress || "") ||
    !["localhost", "127.0.0.1"].includes(req.hostname) ||
    !/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(origin) ||
    req.headers.origin !== origin ||
    !req.is("application/json") ||
    Object.keys(req.headers).some(
      (k) => k === "forwarded" || k.startsWith("x-forwarded-"),
    )
  );
}
// Only a local development browser and local database may bootstrap the portal.
api.post(
  "/instructor-setup",
  rateLimit({
    limit: 12,
    windowMs: 60000,
    skip: (req) => req.body?.checkOnly === true,
  }),
  async (req, res) => {
    if (!localSetup(req))
      return res.status(403).json({
        code: "SETUP_FORBIDDEN",
        error:
          "First-instructor setup requires a local development browser and a local database.",
      });
    res.set("Cache-Control", "no-store");
    if (req.body?.checkOnly === true)
      return res.json({ available: await setupOpen() });
    if (!(await setupOpen())) return res.status(409).json(setupClosed);
    await enroll(req.body, true, res);
  },
);
const mailLimit = rateLimit({
  limit: 15,
  windowMs: 15 * 60_000,
  message: { error: "Too many requests. Please try again later." },
});
api.post("/register", mailLimit, async (req, res) => {
  if (!req.is("application/json"))
    return res
      .status(415)
      .json({
        code: "JSON_REQUIRED",
        error: "Send account details as application/json.",
      });
  await enroll(req.body, false, res);
});
api.post("/verification/resend", mailLimit, async (req, res) => {
  const { email } = credentials.pick({ email: true }).parse(req.body);
  const deliver = verificationMailer(origin);
  if (!deliver) return res.status(503).json(mailUnavailable);
  const { token, verification } = issueVerification(origin);
  const pending = {
    email,
    deletionRequestedAt: { $exists: false },
    $or: [
      { emailVerified: false },
      { teacher: false, emailVerified: { $exists: false } },
    ],
  };
  // A single conditional write reserves the cooldown even across server instances.
  const previous = await users().findOneAndUpdate(
    {
      ...pending,
      $and: [
        {
          $or: [
            { "verification.resendAt": { $lte: new Date() } },
            { verification: { $exists: false } },
          ],
        },
      ],
    },
    { $set: { verification, emailVerified: false } },
    { returnDocument: "before", projection: { id: 1, verification: 1 } },
  );
  if(previous && !await deliver(email,token)){
   await users().updateOne({id:previous.id,"verification.hash":verification.hash},previous.verification?{$set:{verification:previous.verification}}:{$unset:{verification:""}});
   return res.status(503).json(deliveryError);
  }
  res.json({ retryAfter: cooldown });
});
api.post(
  "/verify-email",
  rateLimit({
    limit: 40,
    windowMs: 60000,
    message: { error: "Please try again in a minute." },
  }),
  async (req, res) => {
    const token = req.body?.token;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))
      return res.json({ status: "invalid" });
    const filter = {
      emailVerified: false,
      "verification.hash": digest(token), "verification.site":origin,
      deletionRequestedAt: { $exists: false },
    };
    const now = new Date();
    const verified = await users().findOneAndUpdate(
      { ...filter, "verification.expires": { $gt: now } },
      { $set: { emailVerified: true }, $unset: { verification: "" } },
      { projection: { teacher: 1 } },
    );
    if (verified)
      return res.json({ status: "verified", teacher: verified.teacher });
    const expired = await users().findOne(
      { ...filter, "verification.expires": { $lte: now } },
      { projection: { _id: 1 } },
    );
    res.json({ status: expired ? "expired" : "invalid" });
  },
);
// Revalidate the session and current access before delivering a signed download.
api.get("/material/:ticket", async (req, res) => {
  let access: jwt.JwtPayload;
  try {
    access = jwt.verify(req.params.ticket, secret, {
      audience: "material",
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;
  } catch {
    throw new Invalid("Attachment link expired.");
  }
  const session = await sessions().findOne({
    sid: access.materialSession,
    end: { $gt: new Date() },
  });
  check(session);
  const viewer = await users().findOne({ id: session.user });
  if (!viewer || !verified(viewer) || viewer.deletionRequestedAt)
    return res.sendStatus(401);
  const row = await rooms().findOne({ "data.id": access.room });
  check(row);
  const item = materialTarget(
    row.data,
    access.target,
    session.user,
    access.student,
    access.supplement,
  );
  check(item.file && item.file === access.file);
  res.set("Cache-Control", "private, no-store");
  if (req.query.viewer === "pdfjs") {
    check(
      /\.(pdf|docx)$/i.test(item.fileName || item.file),
      "Document preview unavailable.",
    );
    res.removeHeader("X-Frame-Options");
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    const nonce = randomBytes(18).toString("base64");
    res.set(
      "Content-Security-Policy",
      `default-src 'none'; script-src 'self' 'nonce-${nonce}'; worker-src 'self' blob:; connect-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'self' ${new URL(origin).origin}`,
    );
    res.set("Referrer-Policy", "no-referrer");
    const appearance =
      req.query.appearance === "light" || req.query.appearance === "dark"
        ? req.query.appearance
        : "system";
    return res.type("html").send(pdfViewerHtml(nonce, appearance));
  }
  const data = item.file.startsWith("db-")
    ? await readMaterial(item.file)
    : await download(item.file);
  if (req.query.view === "html") {
    check(data.type === lessonMime, "Document preview unavailable.");
    return wordHtml(res, Buffer.from(data.data));
  }
  if (req.query.inline === "1" && data.type === lessonMime) {
    const preview = await wordPreview(item.file, Buffer.from(data.data));
    // The schedule, session or visibility may have changed during conversion.
    const latest = await rooms().findOne({ "data.id": access.room });
    check(
      latest &&
        materialTarget(
          latest.data,
          access.target,
          session.user,
          access.student,
          access.supplement,
        ).file === item.file,
    );
    check(
      await sessions().findOne({
        sid: access.materialSession,
        end: { $gt: new Date() },
      }),
    );
    return res
      .type("application/pdf")
      .set("Content-Disposition", "inline")
      .send(preview);
  }
  if(data.type==="video/mp4"&&req.query.inline==="1"){
 const bytes=Buffer.from(data.data);
 res.type("video/mp4").set("Content-Disposition","inline").set("Accept-Ranges","bytes");
 const range=req.range(bytes.length);
 if(range===-1||range===-2)return res.set("Content-Range","bytes */"+bytes.length).sendStatus(416);
 if(range){const {start,end}=range[0];return res.status(206).set("Content-Range","bytes "+start+"-"+end+"/"+bytes.length).send(bytes.subarray(start,end+1))}
 return res.send(bytes)
 }
  const inlinePdf = req.query.inline === "1" && data.type === "application/pdf";
  res.type(data.type);
  if (inlinePdf)
    return res
      .set("Content-Disposition", "inline")
      .send(Buffer.from(data.data));
  res.attachment(data.name).send(Buffer.from(data.data));
});
// The public form also works for students without the mobile app. Require
// fresh credentials and explicit confirmation, never a client-provided user ID.
const deletionLimit = rateLimit({
  limit: 10,
  windowMs: 15 * 60 * 1000,
  message: { error: "Too many attempts. Try again in 15 minutes." },
});
const deletion = credentials.extend({ confirm: z.literal(true) });
const validToken=z.string().regex(/^[a-f0-9]{64}$/);
const unavailable="This link is invalid, expired or already used. Request a new link.";
type Intent=Exclude<Purpose,"verify">;
const active={deletionRequestedAt:{$exists:false},suspended:{$ne:true}} as const;
function matchLink(purpose:Purpose,token:string){
 const key=purpose==="verify"?"verification":"links."+purpose;
 return {...active,[key+".site"]:origin,[key+".hash"]:digest(token),[key+".expires"]:{$gt:new Date()}};
}
async function reserve(account:User,purpose:Intent,extra:{address?:string;password?:string}={}){
 const key="links."+purpose;
 const {token,verification}=issueVerification(origin);
 const saved=await users().updateOne({
  id:account.id,password:account.password,email:account.email,...active,
  $or:[{[key]:{$exists:false}},{[key+".resendAt"]:{$lte:new Date()}}]
 },{$set:{[key]:{...verification,...extra}}});
 if(!saved.modifiedCount)return;
 return async()=>{
  const ok=await sendLink(extra.address||account.email,origin,purpose,token);
  if(!ok)await users().updateOne({id:account.id,[key+".hash"]:verification.hash},{$unset:{[key]:""}});
  return ok;
 }
}
// OTPs have too little entropy for a bare digest. Bind each one to a fresh
// issuance, its owner, the current address and this deployment.
function mobileDigest(id:string,email:string,nonce:string,code:string) {
  return createHmac("sha256",secret)
    .update(JSON.stringify(["mobile-login",origin,id,email,nonce,code])).digest("hex");
}
const mobileEmail=credentials.pick({email:true}).extend({mobile:z.literal(true)});
api.post("/auth/otp", mailLimit, async(req,res)=>{
  if(req.headers.origin)return res.sendStatus(403);
  const {email}=mobileEmail.parse(req.body);
  if(!emailConfigured())return res.status(503).json(mailUnavailable);
  const account=await users().findOne({email,...active});
  const code=randomInt(1_000_000).toString().padStart(6,"0");
  const nonce=randomUUID(), now=Date.now();
  const hash=mobileDigest(account?.id??"", email, nonce,code);
  const reserved=await users().updateOne({
    ...active,email,id:account && verified(account) ? account.id : randomUUID(),
    $or:[{"links.mobileOtp":{$exists:false}},{"links.mobileOtp.resendAt":{$lte:new Date(now)}}]
  },{$set:{"links.mobileOtp":{hash,nonce,attempts:5,expires:new Date(now+300000),resendAt:new Date(now+60000)}}});
  // Never reveal eligibility or provider latency. Acknowledges the request only.
  res.status(202).json({pending:true,retryAfter:60});
  if(reserved.modifiedCount && !await sendOtp(email,origin,code)){
    await users().updateOne({email,"links.mobileOtp.nonce":nonce},{$set:{"links.mobileOtp.attempts":0},$unset:{"links.mobileOtp.hash":""}});
  }
});
api.post("/auth/request",mailLimit,async(req,res)=>{
 const {email,purpose}=credentials.pick({email:true}).extend({purpose:z.enum(["login","reset"])}).parse(req.body);
 if(!emailConfigured())return res.status(503).json(mailUnavailable);
 const account=await users().findOne({email,...active});
 if(account&&verified(account)&&(!account.admin||purpose==="login")){
 const deliver=await reserve(account,purpose);
 if(deliver && !await deliver())return res.status(503).json(deliveryError);
 }
 res.status(202).json({pending:true,retryAfter:cooldown});
});
const readLink=z.object({purpose:z.enum(["login","reset","email","password","delete","verify"]),token:validToken});
api.post("/auth/inspect",rateLimit({limit:40,windowMs:60_000}),async(req,res)=>{
 const {token,purpose}=readLink.parse(req.body);
 const user=await users().findOne(matchLink(purpose,token));
 if(!user||(purpose!=="verify"&&!verified(user)))return res.status(400).json({error:unavailable});
 res.json({email:purpose==="email"?user.links?.email?.address:user.email});
});
api.post("/auth/confirm",mailLimit,async(req,res)=>{
 const {token,purpose}=readLink.extend({purpose:z.enum(["reset","email","password"])}).parse(req.body);
 const filter={...matchLink(purpose,token),admin:{$ne:true}};
 const user=await users().findOne(filter);
 if(!user||!verified(user))return res.status(400).json({error:unavailable});
 const email=user.links?.email?.address;
 const password=purpose==="reset"?await bcrypt.hash(credentials.shape.password.parse(req.body.password),12):user.links?.password?.password;
 if(purpose==="email"?!email:!password)return res.status(400).json({error:unavailable});
 const changed=await mongoose.connection.transaction(async session=>{
 const result=await users().updateOne({...filter,id:user.id,password:user.password},{$set:purpose==="email"?{email:email!,emailVerified:true}:{password:password!},$unset:{links:"",verification:""}},{session});
 if(!result.modifiedCount)return false;
 await sessions().deleteMany({user:user.id},{session});
 await deletionTokens().deleteMany({user:user.id},{session});
 return true;
 });
 if(!changed)return res.status(400).json({error:unavailable});
 revokeAccount(user.id);
 await securityNotice(user.email,origin,purpose==="email"?"email":"password");
 res.json({ok:true});
});
async function requestDeletion(account:User|null,password:string,res:express.Response){
 const correct=await bcrypt.compare(password,account?.password??await dummyHash);
 check(account&&verified(account)&&!account.deletionRequestedAt&&correct,"Invalid credentials");
 if(account.admin)return res.status(403).json({error:"This account is managed by the server."});
 if(!emailConfigured())return res.status(503).json(mailUnavailable);
 const deliver=await reserve(account,"delete");
 if(!deliver)return res.status(429).json({error:"Wait a minute before requesting another link."});
 if(!await deliver())return res.status(503).json(deliveryError);
 res.status(202).json({pending:true});
}
api.post("/account/delete-by-email", deletionLimit, async (req, res) => {
  const input = deletion.parse(req.body);
  await requestDeletion(
    await users().findOne({ email: input.email }),
    input.password,
    res,
  );
});
api.post("/account/confirm-deletion", deletionLimit, async (req, res) => {
  const token=validToken.parse(req.body?.token);
  check(req.body.confirm===true,"Confirm deletion to continue.");
  const account=await users().findOne(matchLink("delete",token));
  if(!account||!verified(account)||account.admin)return res.status(400).json({error:unavailable});
  const result=await deleteAccount({account,confirmationHash:digest(token)});
  revokeAccount(account.id);
  res.status(result.pending?202:200).json(result);
});
api.post("/refresh/session", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!isAllowedOrigin(req.headers.origin) || !req.is("application/json"))
    return res.sendStatus(403);
  const token = req.headers.cookie?.match(/(?:^|; )refresh=([a-f0-9]+)/)?.[1];
  const session =
    token &&
    (await sessions().findOne({
      hash: digest(token),
      end: { $gt: new Date() },
    }));
  if (!session)
    return res.json({
      authenticated: false,
      ...(localSetup(req) && { instructorSetup: await setupOpen() }),
    });
  const user = await users().findOne({ id: session.user });
  if (!user || !verified(user) || user.deletionRequestedAt)
    return res.json({ authenticated: false });
  res.json({
    authenticated: true,
    id: user.id,
    name: user.name,
    photo: user.photo,
    teacher: user.teacher,
    admin: user.admin,
    appearance: user.appearance ?? "system",
    token: jwt.sign({ sid: session.sid }, secret, { expiresIn: "15m" }),
  });
});
api.post(
  ["/login", "/refresh"],
  rateLimit({ limit: 20, windowMs: 60000 }),
  async (req, res) => {
    const refresh = randomBytes(40).toString("hex"),
      hash = digest(refresh),
      sid = randomUUID(),
      end = new Date(Date.now() + 604800000);
    if (
      req.path === "/refresh" &&
      req.headers.cookie?.includes("refresh=") &&
      !isAllowedOrigin(req.headers.origin)
    )
      return res.sendStatus(403);
    let user: string;
    if(req.path==="/login" && req.body?.purpose==="mobile-login"){
      if(req.headers.origin)return res.sendStatus(403);
      const {email,code}=mobileEmail.extend({code:z.string().regex(/^\d{6}$/)}).parse(req.body);
      const id=await mongoose.connection.transaction(async session=>{
        const account=await users().findOne({email,...active},{session});
        const otp=account?.links?.mobileOtp;
        if(!account||!verified(account)||!otp||otp.attempts<=0)return;
        const filter={id:account.id,email,...active,"links.mobileOtp.nonce":otp.nonce,
          "links.mobileOtp.attempts":{$gt:0},"links.mobileOtp.expires":{$gt:new Date()}};
        const match=await users().updateOne({...filter,
          "links.mobileOtp.hash":mobileDigest(account.id,email,otp.nonce,code)},
          {$set:{"links.mobileOtp.attempts":0},$unset:{"links.mobileOtp.hash":""}},{session});
        if(!match.modifiedCount){
          await users().updateOne(filter,{$inc:{"links.mobileOtp.attempts":-1}},{session});
          return;
        }
        await sessions().insertOne({sid,user:account.id,hash,end},{session});
        return account.id;
      });
      if(!id)return res.status(400).json({error:"Invalid or expired code. Use the latest code or request a new one."});
      user=id;
    } else if(req.path==="/login"&&req.body?.purpose!==undefined){
     const {purpose,token}=readLink.extend({purpose:z.enum(["login","verify"])}).parse(req.body);
     const account=await mongoose.connection.transaction(async session=>{
       const u=await users().findOneAndUpdate({...matchLink(purpose,token),...(purpose==="verify"?{emailVerified:false}:{})},
         purpose==="verify"?{$set:{emailVerified:true},$unset:{verification:""}}:{$unset:{"links.login":""}},
         {session,returnDocument:"after"});
       if(!u||!verified(u))return;
       await sessions().insertOne({sid,user:u.id,hash,end},{session});
       return u;
     });
     if(!account)return res.status(400).json({error:unavailable});
     user=account.id;
    } else if (req.path === "/login") {
      const b =
        req.body?.mobile === true && !req.headers.origin && req.body.phone !== undefined
          ? phoneCredentials.parse(req.body)
          : credentials.parse(req.body);
      const u = "phone" in b
        ? await phoneAccount(b.phone)
        : await users().findOne({ email: b.email });
      const correct = await bcrypt.compare(
        b.password,
        u?.password ?? (await dummyHash),
      );
      if (!u || u.deletionRequestedAt || !correct)
        return res
          .status(401)
          .json({
            code: "INVALID_CREDENTIALS",
            error: "phone" in b
              ? "Invalid phone number or password. Try your email instead."
              : "Invalid email or password.",
          });
      if (!verified(u))
        return res.status(403).json({
          code: "EMAIL_UNVERIFIED",
          error: "Verify your email before signing in.",
          retryAfter: retryDelay(u),
        });
      user = u.id;
      await sessions().insertOne({ sid, user, hash, end });
      if(!await users().findOne({id:user,password:u.password,email:u.email,...active})){
       await sessions().deleteOne({sid});return res.sendStatus(401)
      }
    } else {
      const old =
        req.headers.cookie?.match(/(?:^|; )refresh=([a-f0-9]+)/)?.[1] ??
        z.string().min(1).max(256).parse(req.body?.refresh);
      const s = await sessions().findOneAndUpdate(
        { hash: digest(old), end: { $gt: new Date() } },
        { $set: { sid, hash, end } },
      );
      if (!s)
        return res
          .status(401)
          .json({ code: "SESSION_EXPIRED", error: "Sign in again" });
      revoke(s.sid);
      user = s.user;
    }
    const u = await users().findOne({ id: user });
    if (!u || !verified(u) || u.deletionRequestedAt) {
      await sessions().deleteOne({ sid });
      return res
        .status(401)
        .json({ code: "SESSION_EXPIRED", error: "Sign in again" });
    }
    const mobile = !req.headers.origin && req.body.mobile === true;
    if (!mobile)
      res.cookie("refresh", refresh, {
        httpOnly: true,
        secure: production,
        sameSite: "strict",
        expires: end,
        path: "/api/v1/refresh",
      });
    res.json({
      id: user,
      name: u.name,
      photo: u.photo,
      teacher: u.teacher,
      admin: u.admin,
      appearance: u.appearance ?? "system",
      token: jwt.sign({ sid }, secret, { expiresIn: "15m" }),
      refresh: mobile ? refresh : undefined,
    });
  },
);
async function authenticate(token: string) {
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as jwt.JwtPayload;
  } catch {
    return;
  }
  const { sid, exp } = payload;
  if (typeof sid !== "string" || typeof exp !== "number") return;
  const session = await sessions().findOne({ sid, end: { $gt: new Date() } });
  if (!session) return;
  const user = await users().findOne({ id: session.user });
  if (user && verified(user) && !user.deletionRequestedAt)
    return { user, sid, exp };
}
export function attachMessaging(server: import("node:http").Server) {
  return attach(server, authenticate, allowedOrigins);
}
api.use(async (req, res, next) => {
  const bearer = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || "");
  const auth = bearer && await authenticate(bearer[1]);
  if (!auth) return res.sendStatus(401);
  res.locals.user = auth.user;
  res.locals.sid = auth.sid;
  res.locals.exportBrand = "Cogni";
  next();
});
api.post(
  ["/password", "/appearance", "/navigation", "/settings"],
  (_req, res, next) => {
    if (res.locals.user.admin)
      return res
        .status(403)
        .json({ error: "This account is managed by the server." });
    next();
  },
);
api.post("/account/change-email",mailLimit,async(req,res)=>{
 const user:User=res.locals.user;
 if(user.admin)return res.sendStatus(403);
 const {email,password}=credentials.parse(req.body);
 check(await bcrypt.compare(password,user.password),"Current password is incorrect.");
 check(email!==user.email,"Enter a different email address.");
 if(!emailConfigured())return res.status(503).json(mailUnavailable);
 const deliver=await reserve(user,"email",{address:email});
 if(!deliver)return res.status(429).json({error:"Wait a minute before requesting another link."});
 if(!await deliver())return res.status(503).json(deliveryError);
 await securityNotice(user.email,origin,"requested");
 res.status(202).json({pending:true});
});
api.post("/account/delete", deletionLimit, async (req, res) => {
  const input = deletion.omit({ email: true }).parse(req.body);
  await requestDeletion(res.locals.user, input.password, res);
});
api.post(
  "/password",
  rateLimit({ limit: 5, windowMs: 15 * 60 * 1000 }),
  async (req, res) => {
    const u: User = res.locals.user;
    check(u);
    const input = z
      .object({
        currentPassword: z.string().min(1),
        newPassword: z
          .string()
          .min(10)
          .refine((value) => Buffer.byteLength(value) <= 72),
      })
      .parse(req.body);
    check(
      await bcrypt.compare(input.currentPassword, u.password),
      "Current password is incorrect.",
    );
    check(
      input.currentPassword !== input.newPassword,
      "Choose a new password different from your current password.",
    );
    if(!emailConfigured())return res.status(503).json(mailUnavailable);
    const deliver=await reserve(u,"password",{password:await bcrypt.hash(input.newPassword,12)});
    if(!deliver)return res.status(429).json({error:"Wait a minute before requesting another link."});
    if(!await deliver())return res.status(503).json(deliveryError);
    res.status(202).json({ pending: true });
  },
);
if (!worker || worker==="people" || worker==="reviews") await faculty(api,worker);
if (!worker || worker==="learning" || worker==="people") await portal(api, changed);
if (!worker || worker==="people" || worker==="media") await community(api, changed);
if (!worker || worker==="messaging") await messaging(api);
if (!worker || worker==="learning") await discussion(api);
if (!worker || worker==="learning") {
 await imports(api);
 await banks(api);
 await analytics(api);
}
notificationRoutes(api);
api.post("/push/register", async (req, res) => {
  await registerPush(res.locals.user.id, res.locals.sid, req.body);
  res.json({ ok: true });
});
api.post("/push/unregister", async (req, res) => {
  await unregisterPush(res.locals.user.id, res.locals.sid, req.body);
  res.json({ ok: true });
});
api.post("/logout", async (_req, res) => {
  await sessions().deleteOne({ sid: res.locals.sid });
  revoke(res.locals.sid);
  res.clearCookie("refresh", { path: "/api/v1/refresh", secure: production, httpOnly: true, sameSite: "strict" });
  res.json({ ok: true });
});
api.get("/rooms", async (req, res) => {
  const u: User = res.locals.user;
  if (u.teacher && req.query.summary === "1") {
    const rows = await rooms()
      .find(
        { "data.owner": u.id },
        {
          projection: {
            "data.id": 1,
            "data.code": 1,
            "data.name": 1,
            "data.section": 1,
            "data.year": 1,
            "data.semester": 1,
            "data.members.name": 1,
            "data.members.id": 1,
            "data.members.active": 1,
            "data.tasks.title": 1,
            "data.tasks.id": 1,
            "data.tasks.work.grade": 1,
            "data.tasks.work.student": 1,
            "data.schedule": 1,
            "data.attendance.id": 1,
            "data.attendance.date": 1,
            "data.attendance.slot": 1,
            "data.claims.id": 1,
            "data.claims.title": 1,
            "data.claims.student": 1,
            "data.quizzes.type": 1,
            "data.lessons.title": 1,
            "data.lessons.id": 1,
            "data.quizzes.title": 1,
            "data.quizzes.id": 1,
            "data.quizzes.end": 1,
            "data.quizzes.final": 1,
            "data.claims.status": 1,
            "data.rewards.title": 1,
            "data.rewards.file": 1,
            "data.rewards.id": 1,
          },
        },
      )
      .toArray();
    await populateMembers(rows.map(row=>row.data));
    return res.json(rows.map((row) => row.data));
  }
  const rows = await rooms()
    .find({ $or: [{ "data.owner": u.id }, { "data.members.id": u.id }] })
    .toArray();
  if(u.teacher) await populateMembers(rows.map(row=>row.data));
  const owners = rows
    .filter(({ data }) => data.members.some((m) => m.id === u.id && m.active))
    .map((x) => x.data.owner);
  const profiles = owners.length ? await users().find({ id: { $in: owners } }, { projection: { id: 1, name: 1, photo:1 } }).toArray() : [];
  const instructors = new Map(profiles.map(x=>[x.id,x.name]));
  const photos = new Map(profiles.map(x=>[x.id,x.photo]));
  for(const {data} of rows) if(photos.has(data.owner))data.instructorPhoto=photos.get(data.owner);
  res.json(rows.map(({ data }) => roomView(data, u.id, instructors)));
});
api.get("/search", async (req, res) => {
  const user: User = res.locals.user;
  const query = z.string().trim().min(2).max(100).parse(req.query.q);
  const page = z.coerce.number().int().min(1).max(100000).default(1).parse(req.query.page);
  const rows = await rooms()
    .find({ $or: [{ "data.owner": user.id }, { "data.members.id": user.id }] })
    .toArray();
  const owners = rows
    .filter(({ data }) => data.members.some((member) => member.id === user.id && member.active))
    .map(({ data }) => data.owner);
  const instructors = new Map(
    owners.length
      ? (await users().find({ id: { $in: owners } }, { projection: { id: 1, name: 1 } }).toArray())
          .map((item) => [item.id, item.name] as const)
      : [],
  );
  if(user.teacher) await populateMembers(rows.map(row=>row.data));
  const visibleRooms = rows
    .filter(
      ({ data }) =>
        data.owner === user.id ||
        data.members.some((member) => member.id === user.id && member.active),
    )
    .map(({ data }) => roomView(data, user.id, instructors) as Room);
  const source = workspaceSearch(visibleRooms, user.teacher, "Dashboard");
  const results = source.all!(query);
  res.json({
    results: results.slice((page - 1) * searchPageSize, page * searchPageSize),
    count: results.length,
    page,
    pageSize: searchPageSize,
  });
});
api.get("/rooms/invitation/:code", async (req, res) => {
  const user: User = res.locals.user;
  check(!user.teacher, "Student account required.");
  const code = z
    .string()
    .regex(/^[a-f0-9]{12}$/i)
    .parse(req.params.code);
  const row = await rooms().findOne(
    { "data.code": code.toLowerCase() },
    {
      projection: {
        "data.id": 1,
        "data.name": 1,
        "data.section": 1,
        "data.year": 1,
        "data.semester": 1,
        "data.members": 1,
      },
    },
  );
  check(row, "Classroom code not found or no longer active.");
  const member = row.data.members.find((item) => item.id === user.id);
  res.json({
    id: row.data.id,
    name: row.data.name,
    section: row.data.section,
    semester: row.data.semester,
    year: row.data.year,
    enrollment:
      member?.active === true ? "enrolled" : member ? "pending" : "available",
  });
});
export function newRoom(owner: string, input: Record<string, unknown>): Room {
  return {
    id: randomUUID(),
    code: randomBytes(6).toString("hex"),
    owner,
    year: z.string().max(30).optional().parse(input.year),
    section: z.string().trim().max(30).optional().parse(input.section),
    semester: z.string().max(30).optional().parse(input.semester),
    name: z.string().trim().min(1).max(180).parse(input.name),
    members: [],
    schedule: [],
    attendance: [],
    tasks: [],
    quizzes: [],
    lessons: [],
    claims: [],
    rewards: [],
    attempts: [],
    ledger: [],
  };
}
// Serialize new memberships with session revocation so a concurrent request
// cannot leave a deleted user enrolled in or owning a new classroom.
async function lockEnrollment(sid: string, session: mongoose.ClientSession) {
  const result = await sessions().updateOne(
    { sid },
    { $currentDate: { lastEnrollment: true } },
    { session },
  );
  check(result.matchedCount, "Sign in again");
}
api.post("/rooms", async (req, res) => {
  const u: User = res.locals.user;
  check(u.teacher);
  const data = newRoom(u.id, req.body);
  await mongoose.connection.transaction(async (session) => {
    await lockEnrollment(res.locals.sid, session);
    await rooms().insertOne({ rev: 0, data }, { session });
  });
  res.json({ ok: true, id: data.id, code: data.code });
});
async function attendanceExport(req: express.Request, res: express.Response) {
  const room = String(req.params.room),
    row = await rooms().findOne({
      "data.id": room,
      "data.owner": res.locals.user.id,
    });
  check(row, "Classroom unavailable.");
  const filters = {
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .parse(req.query.date),
    student: z.string().min(1).optional().parse(req.query.student),
  };
  check(
    !filters.student ||
      row.data.members.some((member) => member.id === filters.student),
    "Student unavailable.",
  );
  return { room: row.data, filters };
}
api.get("/attendance/:room/export.xlsx", async (req, res) => {
  const { room, filters } = await attendanceExport(req, res);
  const data = await attendanceWorkbook(room, filters,res.locals.exportBrand);
  res
    .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    .attachment(res.locals.exportBrand.toLowerCase()+"-attendance.xlsx")
    .send(data);
});
api.get("/attendance/:room/export.pdf", async (req, res) => {
  const { room, filters } = await attendanceExport(req, res);
  res
    .type("application/pdf")
    .attachment(res.locals.exportBrand.toLowerCase()+"-attendance.pdf")
    .send(attendancePdf(room, filters,res.locals.exportBrand));
});
api.post("/files/:room/:target", multipart, payload, async (req, res) => {
  const room = String(req.params.room),
    target = String(req.params.target),
    u = res.locals.user;
  if (req.body?.addDocument === true || req.body?.removeDocument) {
    await mongoose.connection.transaction(async (session) => {
      const row = await rooms().findOne(
        { "data.id": room, "data.owner": u.id },
        { session },
      );
      const lesson = row?.data.lessons.find((l) => l.id === target);
      check(row && lesson?.file && lesson.format!=="Video");
      const files = (lesson.supplements ||= []);
      if (req.body.removeDocument) {
        const index = files.findIndex(
          (f) => f.file === req.body.removeDocument,
        );
        check(index >= 0 && !req.file && req.body.removeFile === true);
        await saveMaterial(req, files[index], session, true);
        files.splice(index, 1);
      } else {
        check(req.file);
        const file: import("../../packages/shared/access.ts").Material = {};
        await saveMaterial(req, file, session, true);
        check(file.file && file.fileName);
        files.push({ file: file.file, fileName: file.fileName });
      }
      await rooms().updateOne(
        { _id: row._id },
        { $set: { data: row.data }, $inc: { rev: 1 } },
        { session },
      );
    });
    return res.json({ ok: true });
  }
  if (req.file) {
    await mongoose.connection.transaction(async (session) => {
      const row = await rooms().findOne({ "data.id": room }, { session });
      check(row);
      const r = row.data,
        teacher = u.id === r.owner;
      const item = materialTarget(r, target, u.id, teacher ? undefined : u.id);
      check(
        !item.file &&
          (teacher
            ? r.lessons.includes(item as Room["lessons"][number])
            : "student" in item && item.grade === undefined),
      );
      await saveMaterial(req, item, session);
      await rooms().updateOne(
        { _id: row._id },
        { $set: { data: r }, $inc: { rev: 1 } },
        { session },
      );
    });
    return res.json({ ok: true });
  }
  const row = await rooms().findOne({ "data.id": room });
  check(row);
  const { student, supplement } = z.object({
    student: z.string().min(1).max(100).optional(),
    supplement: z.string().min(1).max(512).optional(),
  }).parse(req.body ?? {});
  const item = materialTarget(row.data, target, u.id, student, supplement);
  check(item.file, "No attachment.");
  const ticket = jwt.sign(
    {
      room,
      target,
      student,
      supplement,
      file: item.file,
      materialSession: res.locals.sid,
    },
    secret,
    { audience: "material", expiresIn: 60 },
  );
  res.json({ url: "/api/v1/material/" + ticket });
});
api.get("/reward-images/:file",async(req,res)=>{
 const id=res.locals.user.id;
 const file=z.string().regex(/^db-[a-f0-9-]{36}$/).parse(req.params.file);
 check(await rooms().findOne({"data.rewards.file":file,$or:[{"data.owner":id},{"data.members":{$elemMatch:{id,active:true}}}]},{projection:{_id:1}}),"Image unavailable.");
 const data=await readMaterial(file);
 res.json({uri:"data:image/jpeg;base64,"+data.data.toString("base64")});
});
api.post("/rooms/:room/:op", multipart, payload, async (req, res) => {
  const room = String(req.params.room),
    op = String(req.params.op);
  await mongoose.connection.transaction(async (session) => {
    const row = await rooms().findOne(
      op === "join" ? { "data.code": room } : { "data.id": room },
      { session },
    );
    check(
      row,
      op === "join"
        ? "Classroom code not found. Check the code with your instructor."
        : "Classroom unavailable.",
    );
    const target = req.body?.id;
    const materialIds = new Set<string>();
    const collect = (item: {
      file?: string;
      supplements?: { file: string }[];
    }) => {
      if (item.file) materialIds.add(item.file);
      for (const supplement of item.supplements || [])
        materialIds.add(supplement.file);
    };
    if(op==="retireReward")row.data.rewards.filter(r=>r.id===target).forEach(collect);
    if (op === "deleteClass") {
      row.data.rewards.forEach(collect);
      row.data.lessons.forEach(collect);
      row.data.quizzes.forEach(collect);
      row.data.tasks.forEach((task) => {
        collect(task);
        task.work.forEach(collect);
      });
    } else if (op === "deleteLesson") {
      const lesson = row.data.lessons.find((item) => item.id === target);
      check(lesson, "Lesson unavailable.");
      collect(lesson);
    } else if (op === "deleteQuiz") {
      const quiz = row.data.quizzes.find((item) => item.id === target);
      check(quiz, "Assessment unavailable.");
      collect(quiz);
    } else if (op === "deleteExam") {
      const exam = row.data.quizzes.find((item) => item.id === target);
      check(exam, "Exam unavailable.");
      collect(exam);
    } else if (op === "deleteActivity") {
      const task = row.data.tasks.find((item) => item.id === target);
      check(task, "Activity unavailable.");
      collect(task);
      task.work.forEach(collect);
    }
    if (op === "join") await lockEnrollment(res.locals.sid, session);
    const before =
      res.locals.user.teacher || ["request", "cancel", "submit"].includes(op) ||
      row.data.attempts.some(a => a.score == null && a.until <= Date.now())
        ? publication(row.data)
        : undefined;
    act(row.data, res.locals.user, op, { ...req.body, code: room });
    for (const id of materialIds) await retireMaterial(id, session);
    if (op === "deleteClass") {
      await removePosts(room,session);
      const removed = await rooms().deleteOne({ _id: row._id }, { session });
      check(
        removed.deletedCount === 1,
        "Classroom changed. Refresh and retry.",
      );
      return;
    }
    if (op === "lesson")
      check(req.file, "Attach a PDF or DOCX lesson document.");
    if (req.file || req.body?.removeFile === true) {
      const r = row.data,
        own = res.locals.user.id === r.owner;
      const task = r.tasks.find((t) => t.id === req.body.id);
      const product=own&&(op==="reward"||op==="updateReward");
      if(product&&req.file)await normalizePhoto(req.file,true);
      const item = product?(op==="reward"?r.rewards.at(-1):r.rewards.find(x=>x.id===target)):own
        ? op === "activity"
          ? r.tasks.at(-1)
          : op === "updateActivity"
            ? task
            : op === "lesson"
              ? r.lessons.at(-1)
              : op === "quiz"
                ? r.quizzes.at(-1)
                : undefined
        : ["turnIn", "updateWork"].includes(op)
          ? task?.work.find((w) => w.student === res.locals.user.id)
          : undefined;
      check(item, "Attachments are unavailable for this action.");
      check(own || !item.fileHidden, "This attachment is locked.");
      await saveMaterial(req, item, session, op === "lesson");
    }
    if (before) stampPublications(before, row.data);
    await rooms().replaceOne(
      { _id: row._id },
      { data: row.data, rev: row.rev + 1 },
      { session },
    );
    if (before) await classChanges(before, row.data, session);
  });
  res.json({ ok: true });
});
export async function sweep() {
  await cleanupMaterials().catch(() =>
    console.warn("Attachment cleanup will retry."),
  );
  for await (const row of rooms().find({
    "data.attempts": {
      $elemMatch: { until: { $lte: Date.now() }, score: { $exists: false } },
    },
  })) {
    const before = publication(row.data);
    if (!expire(row.data)) continue;
    await mongoose.connection.transaction(async (session) => {
      const saved = await rooms().updateOne(
        { _id: row._id, rev: row.rev },
        { $set: { data: row.data }, $inc: { rev: 1 } },
        { session },
      );
      if (saved.matchedCount) await classChanges(before, row.data, session);
    });
  }
}
app.use(((e, _req, res, next) => {
  // A cancelled download may already have written its response.
  if (res.headersSent) return next(e);
  if (e.type === "entity.parse.failed")
    return res
      .status(400)
      .json({ code: "INVALID_JSON", error: "Send a valid JSON request body." });
  if (
    e instanceof z.ZodError &&
    [
      "/api/v1/register",
      "/api/v1/instructor-setup",
      "/api/v1/login",
      "/api/v1/verification/resend",
    ].includes(_req.path)
  ) {
    const messages: Record<string, string> = {
      birthday:"Select a valid birthday.", gender:"Select a gender.", address:"Enter up to 300 characters for the address.", contactNumber:"Enter a valid contact number.", bio:"Enter up to 1,000 characters for your biography.",
      name: "Enter your full name (up to 100 characters).",
      email: "Enter a valid email address.",
      password:
        "Use at least 10 characters and no more than 72 bytes for your password.",
    };
    const fields = [
      ...new Set(
        e.issues
          .map((issue) => String(issue.path[0]))
          .filter((field) => Object.hasOwn(messages, field)),
      ),
    ];
    return res.status(400).json({
      code: "INVALID_CREDENTIAL_FIELDS",
      fields,
      error:
        fields.map((field) => messages[field]).join(" ") ||
        "Send your account details as JSON.",
    });
  }
  if (e.code === 11000 && _req.originalUrl.startsWith("/api/v1/banks"))
    return res.status(400).json({
      error:
        "A bank with this name or a question with this prompt already exists.",
    });
  if (e.code === "LIMIT_FILE_SIZE" || e.status === 413)
    return res.status(413).json({ error: "Upload exceeds the size limit." });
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
  if (
    e instanceof mongoose.mongo.MongoNetworkError ||
    e instanceof mongoose.mongo.MongoServerSelectionError
  ) {
    console.error("[database]", e.name);
    return res
      .status(503)
      .json({
        code: "DATABASE_UNAVAILABLE",
        error:
          "The database is temporarily unavailable. Please try again later.",
      });
  }
  console.error(e.name);
  res.status(500).json({ error: "Service unavailable" });
}) as express.ErrorRequestHandler);
