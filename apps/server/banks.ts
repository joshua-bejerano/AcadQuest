import { gradingFields } from "./questionFields.ts";
import mongoose from "mongoose";
import type { Router } from "express";
import { randomUUID, randomInt, createHash } from "node:crypto";
import multer from "multer";
import { z } from "zod";
import { check, Invalid } from "./domain.ts";
import { moodleExport, bankTemplate, parseBank } from "./questionFormats.ts";
import {
  formats,
  kinds,
  normalize,
  questionIssue,
  type Bank,
  type StoredQuestion,
} from "../../packages/shared/banks.ts";

const uuid = z.uuid(),
  label = z.string().trim().min(1).max(100);
const content = z.object({
  prompt: z.string().trim().min(1).max(5000),
  type: z.enum(kinds),
  ...gradingFields,
  kind: z.literal("identification").optional(),
  accepted: z
    .array(z.string().trim().min(1).max(500))
    .min(1)
    .max(20)
    .optional(),
  choices: z.array(z.string().trim().min(1).max(5000)).max(10),
  key: z.number().int(),
  tie: z.boolean().default(false),
  topic: z.string().trim().max(100).default(""),
});
type Item = StoredQuestion & { owner: string; fingerprint: string };
const hash = (text: string) =>
  createHash("sha256").update(normalize(text)).digest("hex");
const literal = (s: string) => s.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&");
function asItem(owner: string, bank: string, input: unknown): Item {
  const parsed = content.safeParse(input);
  check(
    parsed.success,
    "Check the prompt, answers, points and feedback. Topics can contain up to 100 characters.",
  );
  const q = parsed.data;
  if (q.type === "SHORTANSWER") {
    q.kind = "identification";
    q.key = -1;
    q.choices = [];
  } else check(!q.accepted && !q.fractions);
  const issue = questionIssue(q, q.type);
  check(!issue, issue);
  return {
    ...q,
    owner,
    bank,
    id: randomUUID(),
    version: 1,
    fingerprint: hash(q.prompt),
  };
}
export async function banks(api: Router) {
  const db = mongoose.connection.db!;
  const collections = db.collection<
      Bank & { owner: string; normalized: string }
    >("questionBanks"),
    items = db.collection<Item>("bankQuestions"),
    previews = db.collection<{
      owner: string;
      bank: string;
      version: number;
      token: string;
      expires: Date;
      questions: Item[];
    }>("bankPreviews");
  await Promise.all([
    collections.createIndex({ owner: 1, normalized: 1 }, { unique: true }),
    collections.createIndex({ owner: 1, id: 1 }, { unique: true }),
    items.createIndex({ owner: 1, bank: 1, fingerprint: 1 }, { unique: true }),
    items.createIndex({ owner: 1, bank: 1, type: 1 }),
    items.createIndex({ owner: 1, id: 1 }, { unique: true }),
    previews.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
  ]);
  api.use("/banks", (_req, res, next) => {
    check(res.locals.user.teacher, "Instructor access required.");
    next();
  });
  api.get("/banks", async (_req, res) => {
    res.json(
      await collections
        .find(
          { owner: res.locals.user.id },
          { projection: { _id: 0, normalized: 0, owner: 0 } },
        )
        .sort({ name: 1 })
        .toArray(),
    );
  });
  api.post("/banks", async (req, res) => {
    const owner = res.locals.user.id,
      name = label.parse(req.body.name),
      normalized = normalize(name);
    const id = req.body.id ? uuid.parse(req.body.id) : randomUUID();
    if (req.body.id) {
      const result = await collections.updateOne(
        { id, owner, version: z.number().parse(req.body.version) },
        { $set: { name, normalized }, $inc: { version: 1 } },
      );
      check(result.matchedCount, "Bank changed. Refresh before renaming.");
    } else
      await collections.insertOne({
        id,
        owner,
        name,
        normalized,
        count: 0,
        version: 1,
      });
    res.json({ id });
  });
  api.get("/banks/template/:format", async (req, res) => {
    const format = z.enum(formats).parse(req.params.format);
    res
      .attachment(res.locals.exportBrand + "-Questions." + format)
      .type("application/octet-stream")
      .send(await bankTemplate(format));
  });
  api.get("/banks/:id/export", async (req, res) => {
    const owner = res.locals.user.id,
      bank = uuid.parse(req.params.id);
    check(await collections.findOne({ id: bank, owner }), "Bank unavailable.");
    const questions = await items
      .find({ bank, owner })
      .sort({ topic: 1, prompt: 1 })
      .toArray();
    check(questions.length, "Add questions before exporting.");
    res
      .attachment("Cogni-Questions.xml")
      .type("application/xml")
      .send(moodleExport(questions));
  });
  api.get("/banks/questions", async (req, res) => {
    const owner = res.locals.user.id;
    const params = z
      .object({
        banks: z.string().max(3700),
        id: uuid.optional(),
        q: z.string().trim().max(100).default(""),
        type: z.enum(["", ...kinds]).default(""),
        page: z.coerce.number().int().positive().max(100000).default(1),
        sort: z.enum(["prompt", "topic", "type"]).default("prompt"),
        dir: z.enum(["asc", "desc"]).default("asc"),
      })
      .parse(req.query);
    const ids = z.array(uuid).min(1).max(100).parse(params.banks.split(","));
    const search = new RegExp(literal(params.q), "i");
    const filter = {
      owner,
      bank: { $in: ids },
      ...(params.id ? { id: params.id } : {}),
      ...(params.type ? { type: params.type } : {}),
      ...(params.q ? { $or: [{ prompt: search }, { topic: search }] } : {}),
    };
    const total = await items.countDocuments(filter);
    const page = Math.min(params.page, Math.max(1, Math.ceil(total / 10)));
    const rows = await items
      .find(filter, { projection: { owner: 0, _id: 0, fingerprint: 0 } })
      .sort({ [params.sort]: params.dir === "asc" ? 1 : -1, id: 1 })
      .skip((page - 1) * 10)
      .limit(10)
      .toArray();
    res.json({ rows, total, page });
  });
  api.post("/banks/select", async (req, res) => {
    const owner = res.locals.user.id;
    const count = z.number().int().min(0).max(100);
    const { banks, ids, MCQ, TRUE_FALSE, SHORTANSWER, prior } = z
      .object({
        banks: z.array(uuid).min(1).max(100),
        ids: z.array(uuid).max(100),
        MCQ: count,
        TRUE_FALSE: count,
        SHORTANSWER: count.default(0),
        prior: z.array(z.string().max(5000)).max(100).default([]),
      })
      .parse(req.body);
    const total = ids.length + MCQ + TRUE_FALSE + SHORTANSWER;
    check(
      total > 0 && prior.length + total <= 100,
      "Choose at least one question and keep the assessment within 100 questions.",
    );
    const filter = { owner, bank: { $in: banks } };
    check(
      (await collections.countDocuments({ owner, id: filter.bank })) ===
        banks.length,
      "Bank unavailable.",
    );
    const manual = await items.find({ ...filter, id: { $in: ids } }).toArray();
    check(
      manual.length === ids.length,
      "A chosen question is unavailable. Refresh your selection.",
    );
    const seen = new Set(prior.map(hash)),
      chosen: Item[] = [];
    for (const id of ids) {
      const q = manual.find((x) => x.id === id)!;
      check(
        !seen.has(q.fingerprint),
        "Duplicate question. Remove it from the selection or assessment.",
      );
      chosen.push(q);
      seen.add(q.fingerprint);
    }
    for (const type of kinds) {
      const needed =
        type === "MCQ"
          ? MCQ
          : type === "SHORTANSWER"
            ? SHORTANSWER
            : TRUE_FALSE;
      if (!needed) continue;
      // Stream the pool and retain only fingerprints and the requested sample.
      const picks: Item[] = [],
        candidates = new Set<string>();
      let n = 0;
      for await (const q of items.find({ ...filter, type })) {
        if (seen.has(q.fingerprint) || candidates.has(q.fingerprint)) continue;
        candidates.add(q.fingerprint);
        const slot = n < needed ? n : randomInt(n + 1);
        n++;
        if (slot < needed) picks[slot] = q;
      }
      check(
        n >= needed,
        "Only " +
          n +
          " unique " +
          (type === "MCQ"
            ? "multiple-choice"
            : type === "SHORTANSWER"
              ? "identification"
              : "true/false") +
          " questions remain.",
      );
      chosen.push(...picks);
      picks.forEach((item) => seen.add(item.fingerprint));
    }
    res.json(
      chosen.map(
        ({
          prompt,
          choices,
          key,
          tie,
          kind,
          points,
          feedback,
          caseSensitive,
          accepted,
          answerFeedback,
          fractions,
        }) => ({
          kind,
          points,
          feedback,
          caseSensitive,
          accepted,
          answerFeedback,
          fractions,
          prompt,
          choices,
          key,
          tie,
        }),
      ),
    );
  });
  api.post(
    "/banks/:bank/preview",
    multer({ limits: { files: 1, fileSize: 5242880, fields: 0 } }).single(
      "file",
    ),
    async (req, res) => {
      const bank = uuid.parse(req.params.bank),
        owner = res.locals.user.id;
      const target = await collections.findOne({ owner, id: bank });
      check(target && req.file, "Select a bank and a file.");
      const preview = await parseBank(req.file);
      const hashes = preview.rows.map((x) => hash(x.question.prompt));
      const prior = new Set(
        await items.distinct("fingerprint", {
          owner,
          bank,
          fingerprint: { $in: hashes },
        }),
      );
      for (const [i, row] of preview.rows.entries()) {
        if (prior.has(hashes[i]))
          row.errors.push("Duplicate question in this bank.");
        prior.add(hashes[i]);
        if ((row.topic?.length ?? 0) > 100)
          row.errors.push("Shorten the topic to 100 characters.");
        row.errors = [...new Set(row.errors)];
      }
      preview.valid = preview.rows.filter((x) => x.errors.length === 0).length;
      if (preview.valid === preview.total && !preview.errors.length) {
        preview.token = randomUUID();
        await previews.insertOne({
          owner,
          bank,
          token: preview.token,
          version: target.version,
          expires: new Date(Date.now() + 900000),
          questions: preview.rows.map((x) =>
            asItem(owner, bank, {
              ...x.question,
              type: x.type,
              topic: x.topic,
            }),
          ),
        });
      }
      res.json(preview);
    },
  );
  api.post("/banks/:bank/:operation", async (req, res) => {
    const owner = res.locals.user.id,
      bank = uuid.parse(req.params.bank),
      operation = req.params.operation;
    await mongoose.connection.transaction(async (session) => {
      const scope = { owner, bank },
        ref = { owner, id: bank };
      const target = await collections.findOne(ref, { session });
      check(target, "Bank unavailable.");
      if (operation === "delete") {
        check(
          req.body.version === target.version,
          "Bank changed. Refresh first.",
        );
        await items.deleteMany(scope, { session });
        await previews.deleteMany(scope, { session });
        await collections.deleteOne(ref, { session });
        return;
      }
      let delta = 0;
      if (operation === "question") {
        const value = asItem(owner, bank, req.body);
        if (req.body.id) {
          const id = uuid.parse(req.body.id),
            version = z.number().int().parse(req.body.version);
          const updated = await items.replaceOne(
            { ...scope, id, version },
            { ...value, id, version: version + 1 },
            { session },
          );
          check(
            updated.matchedCount,
            "Question changed. Refresh and try again.",
          );
        } else {
          await items.insertOne(value, { session });
          delta = 1;
        }
      } else if (operation === "confirm") {
        const preview = await previews.findOneAndDelete(
          {
            ...scope,
            token: uuid.parse(req.body.token),
            expires: { $gt: new Date() },
          },
          { session },
        );
        check(
          preview && preview.version === target.version,
          "Preview expired or bank changed. Preview the file again.",
        );
        await items.insertMany(preview.questions, { session });
        delta = preview.questions.length;
      } else if (operation === "remove" || operation === "move") {
        const ids = z.array(uuid).min(1).max(100).parse(req.body.ids);
        check(
          req.body.version === target.version,
          "Bank changed. Refresh before continuing.",
        );
        const query = { ...scope, id: { $in: ids } };
        if (operation === "move") {
          const to = uuid.parse(req.body.to);
          check(to !== bank);
          const result = await collections.updateOne(
            { owner, id: to },
            { $inc: { version: 1, count: ids.length } },
            { session },
          );
          check(result.matchedCount, "Destination unavailable.");
          const moved = await items.updateMany(
            query,
            { $set: { bank: to }, $inc: { version: 1 } },
            { session },
          );
          check(moved.modifiedCount === ids.length);
        } else
          check(
            (await items.deleteMany(query, { session })).deletedCount ===
              ids.length,
          );
        delta = -ids.length;
      } else throw new Invalid("Unknown bank action.");
      await collections.updateOne(
        ref,
        { $inc: { count: delta, version: 1 } },
        { session },
      );
    });
    res.json({ ok: true });
  });
}
