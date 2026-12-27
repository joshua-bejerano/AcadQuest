import { community, detailsSchema, populateMembers, type Member } from "./community.ts";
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
import helmet from "helmet";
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
  sendAccountDeletionEmail,
  sendPasswordChangeNotification,
} from "./email.ts";
import { sendPush } from "./push.ts";
import { randomUUID, randomBytes } from "node:crypto";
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
const production = process.env.NODE_ENV === "production";
const configuredOrigins = (
  process.env.WEB_ORIGIN || process.env.RENDER_EXTERNAL_URL ||
  "http://localhost:5173"
)
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean)
  .map((value) => new URL(value).origin);
if (production && !configuredOrigins.length)
  throw Error("Set WEB_ORIGIN or RENDER_EXTERNAL_URL.");
const allowedOrigins = new Set(configuredOrigins);
const origin = configuredOrigins[0];
const isAllowedOrigin = (value: string | undefined) =>
  !!value && allowedOrigins.has(value);
if (
  production &&
  [...allowedOrigins].some(
    (value) =>
      !value.startsWith("https://") &&
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(value),
  )
)
  throw Error("Production web origins must use HTTPS.");
await mongoose.connect(z.string().parse(process.env.MONGO_URI), {
  ignoreUndefined: true,
});
if (production) {
  const topology = await mongoose.connection.db!.command({ hello: 1 });
  if (!topology.setName && topology.msg !== "isdbgrid")
    throw Error(
      "AcadQuest requires MongoDB transactions. Use a replica set or sharded cluster.",
    );
}

type User = Member & {
  email: string;
  password: string;
  verification?: ReturnType<typeof issueVerification>["verification"];
  appearance?: "system" | "light" | "dark";
};
// Legacy instructors may predate verification. Students must explicitly verify.
function verified(user: User) {
  return (
    typeof user.teacher === "boolean" &&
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
  users().createIndex({ email: 1 }, { unique: true }),
  mongoose.connection
    .db!.collection("materials")
    .createIndex({ id: 1 }, { unique: true }),
  rooms().createIndex({ "data.code": 1 }, { unique: true }),
  rooms().createIndex({ "data.id": 1 }, { unique: true }),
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
await initializeAdmin();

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
  const { token, verification } = issueVerification();
  let existing = await users().findOne({ email: account.email });
  const deliver = existing ? undefined : verificationMailer(origin);
  if (!existing) {
    if (!deliver) return res.status(503).json(mailUnavailable);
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
  if (existing) {
    // Only the original registrant can resume. Never overwrite pending credentials.
    if (
      !teacher &&
      !existing.teacher &&
      !existing.deletionRequestedAt &&
      !verified(existing) &&
      (await bcrypt.compare(
        credentials.parse(input).password,
        existing.password,
      ))
    ) {
      return res.json({
        pending: true,
        retryAfter: retryDelay(existing),
        existing: true,
      });
    }
    return res.status(409).json({
      code: "EMAIL_REGISTERED",
      error:
        "This email is already registered. Sign in with your original password to continue or request verification.",
    });
  }
  if (!deliver || !(await deliver(account.email, token))) {
    await users().deleteOne({
      id: account.id,
      emailVerified: false,
      "verification.hash": verification.hash,
    });
    return res.status(503).json(deliveryError);
  }
  res.status(teacher ? 201 : 200).json({ pending: true, retryAfter: cooldown });
}
export const app = express(),
  api = express.Router();
const pdfjsRoot = dirname(
  dirname(createRequire(import.meta.url).resolve("pdfjs-dist")),
);
if (process.env.RENDER === "true") app.set("trust proxy", 1);
app.use(helmet());
// Only the invitation scanner needs to compile the bundled QR reader.
app.get(
  /^\/classes\/?$/,
  helmet.contentSecurityPolicy({
    directives: { "script-src": ["'self'", "'wasm-unsafe-eval'"] },
  }),
);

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
  express.json({ limit: "1mb" }),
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
  const { token, verification } = issueVerification();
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
  if (!previous) {
    const current = await users().findOne(pending, {
      projection: { verification: 1 },
    });
    if (current?.verification) {
      const retryAfter = Math.max(1, retryDelay(current));
      res.set("Retry-After", String(retryAfter));
      return res.status(429).json({
        error: "Please wait before requesting another link.",
        retryAfter,
      });
    }
  } else if (!(await deliver(email, token))) {
    await users().updateOne(
      { id: previous.id, "verification.hash": verification.hash },
      previous.verification
        ? { $set: { verification: previous.verification } }
        : { $unset: { verification: "" } },
    );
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
      "verification.hash": digest(token),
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
async function confirmDeletion(
  account: User | null,
  password: string,
  res: express.Response,
) {
  check(
    account && (await bcrypt.compare(password, account.password)),
    "Invalid credentials",
  );
  if (account.admin)
    return res
      .status(403)
      .json({ error: "This account is managed by the server." });
  return finishDeletion(account, res);
}
async function finishDeletion(account: User, res: express.Response) {
  if (account.admin)
    return res
      .status(403)
      .json({ error: "This account is managed by the server." });
  const result = await deleteAccount({ account });
  revokeAccount(account.id);
  res.status(result.pending ? 202 : 200).json(result);
}
async function requestDeletion(
  account: User | null,
  password: string,
  res: express.Response,
) {
  check(
    account && (await bcrypt.compare(password, account.password)),
    "Invalid credentials",
  );
  if (account.admin)
    return res
      .status(403)
      .json({ error: "This account is managed by the server." });
  const client = process.env.CLIENT_URL?.trim() || origin;
  let link: URL;
  try {
    link = new URL("/delete-account", client);
    check(isAllowedOrigin(link.origin));
  } catch {
    return res.status(503).json({ error: "Account confirmation is unavailable." });
  }
  const token = randomBytes(32).toString("hex"),
    expires = new Date(Date.now() + 30 * 60_000);
  await deletionTokens().insertOne({
    hash: digest(token),
    user: account.id,
    expires,
  });
  link.hash = token;
  if (!(await sendAccountDeletionEmail(account.email, link.href))) {
    await deletionTokens().deleteOne({ hash: digest(token) });
    return res.status(503).json({
      error: "We could not send the confirmation email. Please try again later.",
    });
  }
  res.status(202).json({ pending: true });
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
  const token = req.body?.token;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))
    return res.status(400).json({ error: "This confirmation link is invalid or expired." });
  const found = await deletionTokens().findOneAndDelete({
    hash: digest(token),
    expires: { $gt: new Date() },
  });
  const request = found
    ? (found as { user: string }).user
    : undefined;
  if (!request)
    return res.status(400).json({ error: "This confirmation link is invalid or expired." });
  const account = await users().findOne({ id: request });
  if (!account)
    return res.status(400).json({ error: "This confirmation link is invalid or expired." });
  await finishDeletion(account, res);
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
    if (req.path === "/login") {
      const b = credentials.parse(req.body),
        u = await users().findOne({ email: b.email });
      if (
        !u ||
        u.deletionRequestedAt ||
        !(await bcrypt.compare(b.password, u.password))
      )
        return res
          .status(401)
          .json({
            code: "INVALID_CREDENTIALS",
            error: "Invalid email or password.",
          });
      if (!verified(u))
        return res.status(403).json({
          code: "EMAIL_UNVERIFIED",
          error: "Verify your email before signing in.",
          retryAfter: retryDelay(u),
        });
      user = u.id;
      await sessions().insertOne({ sid, user, hash, end });
    } else {
      const old =
        req.headers.cookie?.match(/(?:^|; )refresh=([a-f0-9]+)/)?.[1] ??
        z.string().parse(req.body?.refresh);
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
    payload = jwt.verify(token, secret) as jwt.JwtPayload;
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
  const auth = await authenticate(req.headers.authorization?.slice(7) || "");
  if (!auth) return res.sendStatus(401);
  res.locals.user = auth.user;
  res.locals.sid = auth.sid;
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
    const result = await users().updateOne(
      { id: u.id, admin: { $ne: true }, password: u.password },
      { $set: { password: await bcrypt.hash(input.newPassword, 12) } },
    );
    check(
      result.modifiedCount === 1,
      "Password changed elsewhere. Sign in again.",
    );
    await sessions().deleteMany({
      user: u.id,
      sid: { $ne: res.locals.sid },
    });
    revokeAccount(u.id, res.locals.sid);
    await sendPasswordChangeNotification(u.email);
    res.json({ ok: true });
  },
);
await portal(api, changed);
await community(api, changed);
await messaging(api);
await imports(api);
await banks(api);
await analytics(api);
api.post("/push/register", async (req, res) => {
  const token = z
    .string()
    .regex(/^(Expo|Exponent)PushToken\[[^\]]+\]$/)
    .parse(req.body?.token);
  const user: User = res.locals.user;
  await users().updateMany({ pushTokens: token }, { $pull: { pushTokens: token } });
  await users().updateOne({ id: user.id }, { $addToSet: { pushTokens: token } });
  res.json({ ok: true });
});
api.post("/push/unregister", async (req, res) => {
  const token = z
    .string()
    .regex(/^(Expo|Exponent)PushToken\[[^\]]+\]$/)
    .optional()
    .parse(req.body?.token);
  if (token)
    await users().updateOne(
      { id: res.locals.user.id },
      { $pull: { pushTokens: token } },
    );
  res.json({ ok: true });
});
api.post("/logout", async (_req, res) => {
  await sessions().deleteOne({ sid: res.locals.sid });
  revoke(res.locals.sid);
  res.clearCookie("refresh", { path: "/api/v1/refresh" });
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
  const data = await attendanceWorkbook(room, filters);
  res
    .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    .attachment("acadquest-attendance.xlsx")
    .send(data);
});
api.get("/attendance/:room/export.pdf", async (req, res) => {
  const { room, filters } = await attendanceExport(req, res);
  res
    .type("application/pdf")
    .attachment("acadquest-attendance.pdf")
    .send(attendancePdf(room, filters));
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
      check(row && lesson?.file);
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
  const student = req.body?.student;
  const supplement = req.body?.supplement;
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
api.post("/rooms/:room/:op", multipart, payload, async (req, res) => {
  const room = String(req.params.room),
    op = String(req.params.op);
  let pushNotice:
    | { tokens: string[]; title: string; body: string; url: string }
    | undefined;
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
    if (op === "deleteClass") {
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
    act(row.data, res.locals.user, op, { ...req.body, code: room });
    if (res.locals.user.teacher && ["activity", "lesson", "quiz"].includes(op)) {
      const item =
        op === "activity"
          ? row.data.tasks.at(-1)
          : op === "lesson"
            ? row.data.lessons.at(-1)
            : row.data.quizzes.at(-1);
      const students = row.data.members
        .filter((member) => member.active)
        .map((member) => member.id);
      const recipients = students.length
        ? await users()
            .find(
              { id: { $in: students }, "privacy.classNotifications": { $ne: false } },
              { projection: { pushTokens: 1 } },
            )
            .toArray()
        : [];
      const tokens = recipients.flatMap((recipient) => recipient.pushTokens ?? []);
      if (item && tokens.length) {
        pushNotice = {
          tokens,
          title: `New ${op} in ${row.data.name}`,
          body: item.title,
          url:
            op === "activity"
              ? "/activities"
              : op === "lesson"
                ? "/all-lessons"
                : "/assessments",
        };
      }
    }
    for (const id of materialIds) await retireMaterial(id, session);
    if (op === "deleteClass") {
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
      const item = own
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
    await rooms().replaceOne(
      { _id: row._id },
      { data: row.data, rev: row.rev + 1 },
      { session },
    );
  });
  if (pushNotice) {
    const { tokens, title, body, url } = pushNotice;
    void sendPush(
      [...new Set(tokens)].map((to) => ({
        to,
        title,
        body,
        data: { url },
        sound: "default" as const,
      })),
    );
  }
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
  }))
    if (expire(row.data))
      await rooms().updateOne(
        { _id: row._id, rev: row.rev },
        { $set: { data: row.data }, $inc: { rev: 1 } },
      );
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
