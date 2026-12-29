import { randomUUID, randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import type { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { check } from "./domain.ts";
import { issueVerification } from "./verification.ts";
import { sendLink, emailConfigured } from "./email.ts";
import { origin } from "./origins.ts";
import { deleteAccount } from "./accountDeletion.ts";
import { revokeAccount } from "./messages.ts";
import { rateLimit } from "express-rate-limit";
const active = {
  deletionRequestedAt: { $exists: false },
  suspended: { $ne: true },
};
const teacher = { ...active, teacher: true, emailVerified: { $ne: false } };
const scores = z.array(z.number().int().min(1).max(5)).length(5);
const average = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
export async function faculty(api: Router, worker?: string) {
  const db = mongoose.connection.db!,
    users = db.collection("users"),
    rooms = db.collection("rooms"),
    reviews = db.collection<{
      instructor: string;
      student: string;
      text: string;
      scores: number[];
      date: Date;
    }>("instructorReviews");
  if (worker !== "people")
    await reviews.createIndex({ instructor: 1, student: 1 }, { unique: true });
  if (worker !== "reviews")
    api
      .route("/instructors")
      .all((_, res, next) => {
        if (!res.locals.user.admin) return res.sendStatus(403);
        next();
      })
      .post(
        rateLimit({ windowMs: 60000, limit: 10 }),
        async (req, res, next) => {
          const b = req.body;
          if (b.action === "invite") {
            const email = z
                .email()
                .parse(z.string().parse(b.email).trim().toLowerCase()),
              name = z.string().trim().min(1).max(100).parse(b.name);
            check(emailConfigured(), "Email is unavailable.");
            const { token, verification } = issueVerification(origin),
              id = randomUUID();
            check(
              !(await users.findOne({ email })),
              "This address already has an account.",
            );
            await users.insertOne({
              id,
              email,
              name,
              createdAt: new Date(),
              teacher: true,
              password: await bcrypt.hash(randomBytes(32).toString("hex"), 12),
              emailVerified: false,
              verification,
            });
            if (!(await sendLink(email, origin, "verify", token))) {
              await users.deleteOne({
                id,
                emailVerified: false,
                "verification.hash": verification.hash,
              });
              check(false, "Invitation failed. Try again.");
            }
          } else if (b.action === "delete") {
            const id = z.uuid().parse(b.id);
            check(id !== res.locals.user.id);
            await deleteAccount({ managedInstructorId: id });
            revokeAccount(id);
          } else if(b.action==="edit"){
            const id=z.uuid().parse(b.id);
            const name=z.string().trim().min(1).max(100).parse(b.name);
            check((await users.updateOne({id,teacher:true,admin:{$ne:true},deletionRequestedAt:{$exists:false}},{$set:{name}})).matchedCount,"Instructor unavailable.");
          } else {
            const id = z.uuid().parse(b.id);
            await mongoose.connection.transaction(async (session) => {
              if (b.action === "assign") {
                check(
                  (
                    await users.updateOne(
                      { id, ...teacher },
                      { $currentDate: { assignmentAt: true } },
                      { session },
                    )
                  ).matchedCount,
                  "Select a verified instructor.",
                );
                const room = z.uuid().parse(b.room);
                check(
                  (
                    await rooms.updateOne(
                      {
                        "data.id": room,
                        "data.owner": z.uuid().parse(b.owner),
                      },
                      { $set: { "data.owner": id }, $inc: { rev: 1 } },
                      { session },
                    )
                  ).matchedCount,
                  "Class changed. Refresh and try again.",
                );
              } else {
                check(
                  ["suspend", "restore"].includes(b.action) &&
                    id !== res.locals.user.id,
                );
                check(
                  !(await rooms.findOne({ "data.owner": id }, { session })),
                  "Reassign all classes first.",
                );
                check(
                  (
                    await users.updateOne(
                      {
                        id,
                        teacher: true,
                        admin: { $ne: true },
                        deletionRequestedAt: { $exists: false },
                      },
                      {
                        $set: { suspended: b.action === "suspend" },
                        $unset: { links: "" },
                      },
                      { session },
                    )
                  ).matchedCount,
                );
                await db
                  .collection("sessions")
                  .deleteMany({ user: id }, { session });
              }
            });
            if (b.action !== "assign") revokeAccount(id);
          }
          next();
        },
      )
      .all(async (req, res) => {
        if (!["GET", "POST"].includes(req.method)) return res.sendStatus(405);
        const teachers = await users
          .find(
            { teacher: true, deletionRequestedAt: { $exists: false } },
            {
              projection: {
                _id: 0,
                id: 1,
                email: 1,
                name: 1,
                admin: 1,
                emailVerified: 1,
                suspended: 1,
              },
            },
          )
          .sort({ name: 1 })
          .toArray();
        const classes = await rooms
          .find(
            {},
            { projection: { "data.name": 1, "data.owner": 1, "data.id": 1 } },
          )
          .toArray();
        res.json({ teachers, classes: classes.map((r) => r.data) });
      });
  if (worker === "people") return;
  api.route("/reviews/:id").all(async (req, res) => {
    const me = res.locals.user,
      instructor = z.uuid().parse(req.params.id),
      student = me.id;
    check(
      !me.blocked?.includes(instructor) &&
        (await users.findOne({
          id: instructor,
          ...teacher,
          blocked: { $ne: student },
        })),
      "Instructor unavailable.",
    );
    const key = { instructor, student };
    const eligible =
      !me.teacher &&
      student !== instructor &&
      !!(await rooms.findOne(
        {
          "data.owner": instructor,
          "data.members": { $elemMatch: { id: student, active: true } },
        },
        { projection: { _id: 1 } },
      ));
    if (req.method === "POST") {
      const action = z
        .enum(["create", "edit", "delete"])
        .parse(req.body.action);
      if (action === "delete")
        check((await reviews.deleteOne(key)).deletedCount);
      else {
        if (!eligible) return res.sendStatus(403);
        const value = {
          text: z.string().trim().min(1).max(2000).parse(req.body.text),
          scores: scores.parse(req.body.scores),
          date: new Date(),
        };
        if (action === "create") await reviews.insertOne({ ...key, ...value });
        else
          check((await reviews.updateOne(key, { $set: value })).matchedCount);
      }
    } else if (req.method !== "GET") return res.sendStatus(405);
    const rows = await reviews
      .find({ instructor })
      .sort({ date: -1 })
      .toArray();
    const authors = new Map(
      (
        await users
          .find(
            {
              ...active,
              id: { $in: rows.map((r) => r.student), $nin: me.blocked || [] },
              blocked: { $ne: student },
            },
            { projection: { id: 1, name: 1, photo: 1 } },
          )
          .toArray()
      ).map((u) => [u.id, u]),
    );
    const items = rows
      .filter((r) => authors.has(r.student))
      .map(({ student, scores, text, date }) => ({
        student,
        scores,
        text,
        date,
        rating: average(scores),
        name: authors.get(student)!.name,
        photo: authors.get(student)!.photo,
      }));
    res.json({
      items,
      eligible,
      average: average(items.map((i) => i.rating)),
      distribution: [5, 4, 3, 2, 1].map(
        (n) => items.filter((r) => Math.round(r.rating) === n).length,
      ),
      categories: Array.from({ length: 5 }, (_, i) => ({
        value: average(items.map((r) => r.scores[i])),
        mentions: items.filter((r) => r.scores[i] >= 4).length,
      })),
    });
  });
}
