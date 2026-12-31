import {gradingFields} from "./questionFields.ts";
import { classChanges, stampPublications, publication } from "./push.ts";
import { detailsSchema } from "./community.ts";
import { multipart, payload, saveMaterial } from "./material.ts";
import type { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { act, check, accessWindow, setVisibility } from "./domain.ts";
import type { Room } from "../../packages/shared/index.ts";

import {formats,videoLink} from "../../packages/shared/lessonContent.ts";
function content(d:DraftInput,file?:string,publish=true){
 const format=d.format||"File";
 if(format==="Video"){
 const videoUrl=videoLink(d.videoUrl);
 check(!d.videoUrl||videoUrl,"Provide an HTTPS MP4 or YouTube URL.");
 check(videoUrl?!file:(!publish&&!file)||/\.mp4$/i.test(file||""),"Choose an MP4 or a video link.");
 return {format,videoUrl:videoUrl||undefined}
 }
 if(format==="Text")check(!file,"Remove the attachment to publish text.");
 else if(publish||file)check(file&&/\.(pdf|docx)$/i.test(file),"Attach a PDF or DOCX lesson document.");
 return {format,videoUrl:undefined}
}
type DraftInput=z.infer<typeof draftSchema>;
const text = z.string().max(5000);
const draftSchema = z.object({
  id: z.uuid(),
  room: z.uuid(),
  kind: z.enum(["lesson", "quiz"]),
  version: z.number().int().nonnegative(),
  title: text,
  term: z.enum(["Preliminary", "Midterm", "Prefinal", "Final"]).optional(),
  type: z.enum(["Quiz", "Exam"]).optional(),
  start: z.number().int().positive().max(8640000000000000).optional(),
  end: z.number().int().positive().max(8640000000000000).optional(),
  format:z.enum(formats).optional(),videoUrl:z.string().trim().max(2048).optional(),body: text.optional(),
  hidden: z.boolean().optional(),
  questions: z
    .array(
      z.object({
        ...gradingFields,kind:z.literal("identification").optional(),accepted:z.array(z.string().max(500)).max(20).optional(),
        prompt: text,
        choices: z.array(text).max(10),
        // A draft may have no selected choice. Publishing still requires a valid index.
        key: z.number().int().min(-1),
        tie: z.boolean(),
      }),
    )
    .max(100)
    .optional(),
  seconds: z.string().max(12).optional(),
  minutes: z.string().max(12).optional(),
  pass: z.string().max(12).optional(),
});
type Draft = z.infer<typeof draftSchema> & {
  owner: string;
  file?: string;
  fileName?: string;
  hidden?: boolean;
  fileHidden?: boolean;
};
const settings = z.object({
  ...detailsSchema.shape,
  name: z.string().trim().min(1).max(100),
  compact: z.boolean().optional(),
  version: z.number().int().nonnegative(),
});
const appearanceSchema = z.enum(["system", "light", "dark"]);
const db = () => mongoose.connection.db!;
const drafts = () => db().collection<Draft>("editorDrafts");
const rooms = () => db().collection<{ data: Room; rev: number }>("rooms");
const users = () =>
  db().collection<{
    id: string;
    name: string;
    admin?: boolean;
    compact?: boolean;
    appearance?: z.infer<typeof appearanceSchema>;
    settingsVersion?: number;
  }>("users");
const conflict =
  "Another tab changed this record. Reload before editing again.";
export async function portal(api: Router, changed: (id: string) => void) {
  await drafts().createIndex({ id: 1 }, { unique: true });
  await drafts().createIndex({ owner: 1, room: 1 });
  api.get("/workspace", async (req, res) => {
    const u = res.locals.user;
    check(u.teacher);
    res.json({
      drafts: req.query.summary
        ? []
        : await drafts()
            .find({ owner: u.id }, { projection: { _id: 0 } })
            .toArray(),
      profile: {
        name: u.name,
        photo: u.photo,
        ...(u.admin ? { admin: true, id: u.id } : { email: u.email }),
        compact: u.compact ?? false,
        appearance: u.appearance ?? "system",
        version: u.settingsVersion ?? 0,
      },
    });
  });
  api.post("/appearance", async (req, res) => {
    const appearance = appearanceSchema.parse(req.body.appearance);
    await users().updateOne(
      { id: res.locals.user.id, admin: { $ne: true } },
      { $set: { appearance } },
    );
    res.json({ appearance });
  });
  api.post("/navigation", async (req, res) => {
    const u = res.locals.user;
    check(u.teacher);
    const compact = z.boolean().parse(req.body.compact);
    await users().updateOne(
      { id: u.id, admin: { $ne: true } },
      { $set: { compact } },
    );
    res.json({ compact });
  });
  api.post(["/settings", "/settings/details"], async (req, res) => {
    const u = res.locals.user;
    const { name, compact, version, ...details } = settings.parse(req.body);
    check(u.teacher || compact === undefined);
    if (u.admin) check(name === u.name && compact === undefined);
    const result = await users().updateOne(
      {
        id: u.id,
        ...(u.admin ? { admin: true, name: u.name } : { admin: { $ne: true } }),
        ...(version
          ? { settingsVersion: version }
          : {
              $or: [
                { settingsVersion: 0 },
                { settingsVersion: { $exists: false } },
              ],
            }),
      },
      {
        $set: {
          name,
          ...details,
          ...(compact === undefined ? {} : { compact }),
        },
        $inc: { settingsVersion: 1 },
      },
    );
    check(result.modifiedCount, conflict);
    changed(u.id);
    res.json({ ok: true });
  });
  api.post("/editor/visibility", async (req, res) => {
    const u = res.locals.user;
    check(u.teacher && !req.body.student);
    const key = {
      owner: u.id,
      id: z.uuid().parse(req.body.id),
      version: z.number().int().positive().parse(req.body.version),
    };
    const draft = await drafts().findOne(key);
    check(draft, conflict);
    setVisibility(draft, req.body);
    const field = req.body.scope === "file" ? "fileHidden" : "hidden";
    const result = await drafts().updateOne(key, {
      $set: { [field]: draft[field] },
      $inc: { version: 1 },
    });
    check(result.modifiedCount, conflict);
    res.json({ ok: true });
  });
  api.post("/editor", multipart, payload, async (req, res) => {
    const u = res.locals.user;
    check(u.teacher);
    const d = draftSchema.parse(req.body),
      publish = req.body.publish === true;
    accessWindow(d);
    if(d.kind==="lesson"&&(d.format==="Text"||d.format==="Video"&&d.videoUrl)){
      check(!req.file); req.body.removeFile=true;
    }
    const key = { id: d.id, owner: u.id, room: d.room, kind: d.kind };
    await mongoose.connection.transaction(async (session) => {
      const row = await rooms().findOne(
        { "data.id": d.room, "data.owner": u.id },
        { session },
      );
      check(row);
      const r = row.data;
      const before = publication(r);
      const existing =
        d.kind === "lesson"
          ? r.lessons.find((x) => x.id === d.id)
          : r.quizzes.find((x) => x.id === d.id);
      // File and visibility operations address a resource by room and ID.
      check(
        !r.tasks.some((x) => x.id === d.id) &&
          !(d.kind === "quiz" ? r.lessons : r.quizzes).some(
            (x) => x.id === d.id,
          ),
        conflict,
      );
      if (existing) {
        check(
          publish && req.body.original === JSON.stringify(existing),
          conflict,
        );
        await saveMaterial(req, existing, session, d.kind === "lesson");
        if ("body" in existing) {
          check(!existing.supplements?.length||!d.format||d.format==="File","Remove extra documents before changing type.");Object.assign(existing,content(d,existing.fileName));
          Object.assign(existing, accessWindow(d));
          existing.term = d.term;
          existing.title = text.trim().min(1).parse(d.title);
          existing.body = text.trim().min(1).parse(d.body);
          if (d.hidden !== undefined) existing.hidden = d.hidden;
        } else {
          check(
            !existing.final &&
              existing.end > Date.now() &&
              !r.attempts.some((x) => x.quiz === d.id),
            "Only open assessments with no attempts can be edited.",
          );
          act(
            r,
            u,
            "quiz",
            req.body.changeSchedule === true
              ? d
              : {
                  ...d,
                  start: d.start ?? existing.start,
                  end: d.end ?? existing.end,
                },
          );
          const next = r.quizzes.pop()!;
          Object.assign(existing, next, {
            id: d.id,
            end: next.end,
            start: next.start,
            type: d.type ?? existing.type,
            term: d.term ?? existing.term,
          });
        }
      } else {
        const prior = await drafts().findOne(key, { session });
        check((prior?.version ?? 0) === d.version, conflict);
        const material = {
          file: prior?.file,
          fileName: prior?.fileName,
          fileHidden: prior?.fileHidden,
          hidden: prior?.hidden,
        };
        material.hidden = d.hidden ?? material.hidden;
        await saveMaterial(req, material, session, d.kind === "lesson");
        if(d.kind==="lesson")Object.assign(material,content(d,material.fileName,publish));
        if (!publish) {
          const saved = {
            ...d,
            ...material,
            owner: u.id,
            version: d.version + 1,
          };
          if (prior)
            await drafts().replaceOne({ _id: prior._id }, saved, { session });
          else await drafts().insertOne(saved, { session });
          return;
        }

        act(r, u, d.kind, d);
        const created =
          d.kind === "lesson" ? r.lessons.at(-1)! : r.quizzes.at(-1)!;
        created.id = d.id;
        if (material.hidden) created.hidden = true;
        if (material.file||d.kind==="lesson") Object.assign(created, material);
        if (prior) await drafts().deleteOne({ _id: prior._id }, { session });
      }
      stampPublications(before, r);
      await rooms().updateOne(
        { _id: row._id },
        { $set: { data: r }, $inc: { rev: 1 } },
        { session },
      );
      await classChanges(before, r, session);
    });
    res.json({ id: d.id, version: d.version + 1 });
  });
}
