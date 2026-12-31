import type { Request, RequestHandler } from "express";
import multer from "multer";
import sharp from "sharp";
import mongoose, { type ClientSession } from "mongoose";
import { randomUUID, createHash } from "node:crypto";
import { check, Invalid, checkAccess } from "./domain.ts";
import type { Material } from "../../packages/shared/access.ts";
import type { Room } from "../../packages/shared/index.ts";
import { deleteObject } from "./files.ts";
import {
  documentContentsIssue,
  lessonMime,
} from "../../packages/shared/documents.ts";
import mammoth from "mammoth";
const files = () =>
  mongoose.connection.db!.collection<{
    id: string;
    type: string;
    data: Buffer;
    hash: string;
    name: string;
  }>("materials");
const cleanup = () =>
  mongoose.connection.db!.collection<{ key: string }>("retiredObjects");
export async function cleanupMaterials() {
  if (!process.env.S3_BUCKET) return;
  for (const item of await cleanup().find().limit(20).toArray()) {
    await deleteObject(item.key);
    await cleanup().deleteOne({ _id: item._id });
  }
}
export const multipart = multer({
  limits: { fileSize: 8388608, files: 1, fields: 3, fieldSize: 1048576 },
}).single("file");
export const payload: RequestHandler = (req, _res, next) => {
  if (req.is("multipart/form-data") && req.body?.payload !== undefined) {
    try {
      const body = JSON.parse(req.body.payload);
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw Error();
      req.body = body;
    } catch {
      throw new Invalid("Invalid form data.");
    }
  }
  next();
};
// Walk ISO BMFF boxes within their declared boundaries. Never decode untrusted media.
function validVideo(bytes: Buffer) {
  function boxes(data: Buffer, visit: (name: string, body: Buffer) => void) {
    for (let pos = 0; pos < data.length;) {
      if (pos + 8 > data.length) return false;
      const size = data.readUInt32BE(pos);
      const header = size === 1 ? 16 : 8;
      if (pos + header > data.length) return false;
      const length =
        size === 1
          ? Number(data.readBigUInt64BE(pos + 8))
          : size || data.length - pos;
      if (length < header || length > data.length - pos) return false;
      visit(
        data.toString("latin1", pos + 4, pos + 8),
        data.subarray(pos + header, pos + length),
      );
      pos += length;
    }
    return true;
  }
  let video = false,
    media = false;
  if (bytes.toString("latin1", 4, 8) !== "ftyp" || bytes.readUInt32BE(0) < 16)
    return false;
  const valid = boxes(bytes, (name, body) => {
    if (name === "mdat" && body.length) media = true;
    if (name === "moov")
      boxes(body, (track, trak) => {
        if (track === "trak")
          boxes(trak, (stream, mdia) => {
            if (stream === "mdia")
              boxes(mdia, (type, hdlr) => {
                if (
                  type === "hdlr" &&
                  hdlr.toString("latin1", 8, 12) === "vide"
                )
                  video = true;
              });
          });
      });
  });
  return valid && video && media;
}
async function validated(
  f: Express.Multer.File,
  allowDocx: boolean,
  video = false,
) {
  const b = f.buffer;
  const name = f.originalname
    .split(/[\\/]/)
    .pop()!
    .replace(/[\u0000-\u001f]/g, "")
    .slice(-180);
  let type = "";
  if (video) {
    check(
      /\.mp4$/i.test(name) && validVideo(b),
      "Choose a valid MP4 video up to 8 MB.",
    );
    type = "video/mp4";
  } else if (
    /\.pdf$/i.test(name) &&
    (await documentContentsIssue(name, Uint8Array.from(b))) === ""
  )
    type = "application/pdf";
  else if (
    allowDocx &&
    /\.docx$/i.test(name) &&
    (await documentContentsIssue(name, Uint8Array.from(b))) === ""
  ) {
    try {
      await mammoth.extractRawText({ buffer: b });
      type = lessonMime;
    } catch {
      type = "";
    }
  } else if (
    !allowDocx &&
    /\.png$/i.test(name) &&
    b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
    b.subarray(-12).includes("IEND")
  )
    type = "image/png";
  else if (
    !allowDocx &&
    /\.jpe?g$/i.test(name) &&
    b[0] === 255 &&
    b[1] === 216 &&
    b[2] === 255 &&
    b.at(-2) === 255 &&
    b.at(-1) === 217
  )
    type = "image/jpeg";
  check(
    type && (f.mimetype === type || f.mimetype === "application/octet-stream"),
    video
      ? "Choose an MP4 video."
      : allowDocx
        ? "Choose a valid PDF or DOCX lesson document up to 8 MB."
        : "Choose a valid PDF, JPEG or PNG up to 8 MB.",
  );
  if (type === "image/png" || type === "image/jpeg") {
    // Decode at bounded resolution before accepting a signature-matching upload.
    try {
      await sharp(b, { limitInputPixels: 50000000, failOn: "error" })
        .resize(1, 1).toBuffer();
    } catch {
      throw new Invalid("Choose a valid JPEG or PNG up to 50 megapixels.");
    }
  }
  return {
    type,
    name,
    hash: createHash("sha256").update(b).digest("hex"),
    data: b,
  };
}
// A file change and its parent write commit together. Cancelling a picker sends no bytes.
export async function saveMaterial(
  req: Request,
  record: Material,
  session: ClientSession,
  allowDocx = false,
) {
  const remove = req.body?.removeFile === true;
  if (!req.file && !remove) return;
  check(!remove || !req.file, "Choose either replacement or removal.");
  const original = record.file;
  if (req.file) {
    const value = await validated(
      req.file,
      allowDocx,
      allowDocx &&
        req.body.format === "Video" &&
        req.body.kind === "lesson" &&
        req.path === "/editor",
    );
    if (
      original &&
      (await files().findOne(
        { id: original, hash: value.hash },
        { session, projection: { id: 1 } },
      ))
    )
      return;
    record.file = "db-" + randomUUID();
    record.fileName = value.name;
    await files().insertOne({ ...value, id: record.file }, { session });
  } else {
    delete record.file;
    delete record.fileName;
    delete record.fileHidden;
  }
  if (original) {
    if (original.startsWith("db-"))
      await files().deleteOne({ id: original }, { session });
    else await cleanup().insertOne({ key: original }, { session });
  }
}
export async function retireMaterial(id: string, session: ClientSession) {
  if (id.startsWith("db-")) await files().deleteOne({ id }, { session });
  else await cleanup().insertOne({ key: id }, { session });
}
export function materialTarget(
  r: Room,
  target: string,
  user: string,
  student?: string,
  supplement?: string,
) {
  const teacher = r.owner === user;
  check(teacher || r.members.some((m) => m.id === user && m.active));
  const lesson = r.lessons.find((l) => l.id === target);
  const quiz = r.quizzes.find((q) => q.id === target);
  const task = r.tasks.find((t) => t.id === target);
  const parent = lesson || quiz || task;
  check(parent);
  if (!teacher) {
    checkAccess(parent);
    if (quiz)
      check(
        r.attempts.some(
          (a) =>
            a.student === user &&
            a.quiz === target &&
            a.score === undefined &&
            a.until > Date.now(),
        ),
      );
  }
  if (task && student) {
    check(teacher || student === user);
    const work = task.work.find((w) => w.student === student);
    check(work && (teacher || !work.fileHidden));
    return work;
  }
  check(teacher || !parent.fileHidden);
  if (supplement !== undefined) {
    const extra = lesson?.supplements?.find((x) => x.file === supplement);
    check(extra, "Document unavailable.");
    return extra;
  }
  return parent;
}
export async function readMaterial(id: string) {
  const result = await files().findOne({ id });
  check(result, "Attachment unavailable.");
  return {
    ...result,
    data: Buffer.isBuffer(result.data)
      ? result.data
      : Buffer.from((result.data as { buffer: Uint8Array }).buffer),
  };
}
