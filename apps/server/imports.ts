import type { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { randomUUID, createHash } from "node:crypto";
import { check } from "./domain.ts";
import { template, parse } from "./workbook.ts";
import { templateName, type Draft } from "../../packages/shared/teaching.ts";
import type { Question } from "../../packages/shared/index.ts";
export async function imports(api: Router) {
  const db = mongoose.connection.db!;
  const previews = db.collection<{
    token: string;
    owner: string;
    draft: string;
    version: number;
    mode: string;
    questions: Question[];
    hash: string;
    expires: Date;
  }>("questionPreviews");
  const drafts = db.collection<Draft & { owner: string }>("editorDrafts");
  await previews.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  await previews.createIndex({ token: 1 }, { unique: true });
  api.use("/assessments", (_req, res, next) => {
    check(res.locals.user.teacher);
    next();
  });
  api.get("/assessments/import/template", async (_, res) =>
    res.attachment(templateName).send(await template()),
  );
  const path = "/assessments/:id/import/";
  const max = Math.min(
    5242880,
    Math.max(1, Number(process.env.IMPORT_BYTES) || 5242880),
  );
  api.post(
    path + "preview",
    multer({
      limits: { files: 1, fields: 2, fileSize: max, fieldSize: 100 },
    }).single("file"),
    async (req, res) => {
      const owner = res.locals.user.id,
        draft = req.params.id as string,
        mode = req.body?.mode || "append";
      check(mode === "append" || mode === "replace");
      const d = await drafts.findOne({ owner, id: draft, kind: "quiz" });
      check(
        d && d.version === Number(req.body.version),
        "Save and reload this assessment draft first.",
      );
      check(
        req.file && /\.xlsx$/i.test(req.file.originalname),
        "Select an .xlsx file.",
      );
      const result = await parse(req.file.buffer, d, mode);
      if (result.valid === result.total && !result.errors.length) {
        const questions = [
          ...(mode === "append" ? d.questions || [] : []),
          ...result.rows.map((x) => x.question),
        ];
        if (Buffer.byteLength(JSON.stringify({ ...d, questions })) > 900000)
          result.errors.push("Draft exceeds the text size limit.");
        else {
          result.token = randomUUID();
          await previews.insertOne({
            token: result.token,
            owner,
            draft,
            version: d.version,
            mode,
            questions,
            hash: createHash("sha256").update(req.file.buffer).digest("hex"),
            expires: new Date(Date.now() + 900000),
          });
        }
      }
      res.json(result);
    },
  );
  api.post(path + "confirm", async (req, res) => {
    const owner = res.locals.user.id,
      draft = req.params.id,
      token = req.body.token;
    check(typeof token === "string");
    await mongoose.connection.transaction(async (session) => {
      const p = await previews.findOneAndDelete(
        { owner, draft, token, expires: { $gt: new Date() } },
        { session },
      );
      check(p, "Preview expired or already imported.");
      check(
        p.mode === "append" || req.body.replace === true,
        "Confirm replacement first.",
      );
      const result = await drafts.updateOne(
        { owner, id: draft, kind: "quiz", version: p.version },
        { $set: { questions: p.questions }, $inc: { version: 1 } },
        { session },
      );
      check(result.modifiedCount, "Draft changed. Reload and preview again.");
      await db
        .collection("importAudit")
        .insertOne(
          {
            owner,
            draft,
            hash: p.hash,
            mode: p.mode,
            version: p.version + 1,
            time: new Date(),
            count: p.questions.length,
          },
          { session },
        );
    });
    res.json({ ok: true });
  });
}
