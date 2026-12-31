import {totalPoints} from "../../packages/shared/identification.ts";
import type { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { check } from "./domain.ts";
import type { Room } from "../../packages/shared/index.ts";
import type { Dashboard } from "../../packages/shared/teaching.ts";
import { fromLocal, localTime } from "../../packages/shared/access.ts";
const day = 86400000;
const filters = z.object({
  room: z.uuid().optional(),
  year: z.string().max(30).optional(),
  semester: z.string().max(30).optional(),
  term: z.enum(["Preliminary", "Midterm", "Prefinal", "Final"]).optional(),
  type: z.enum(["Quiz", "Exam"]).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
const percent = (n: number, d: number) =>
  d ? Math.round((1000 * n) / d) / 10 : null;
export function summarize(
  rooms: Room[],
  f: z.infer<typeof filters>,
  now = Date.now(),
) {
  const to = f.to
      ? fromLocal(
          new Date(Date.parse(f.to) + day).toISOString().slice(0, 10) +
            "T00:00",
        )!
      : now + 1,
    from = f.from ? fromLocal(f.from + "T00:00")! : to - 366 * day;
  check(
    to > from && to - from <= 3660 * day,
    "Choose a date range of up to ten years.",
  );
  const result: Dashboard = {
    classes: rooms.length,
    next: {},
    students: 0,
    active: 0,
    pending: 0,
    requests: 0,
    claims: 0,
    average: null,
    earned: 0,
    redeemed: 0,
    available: 0,
    finalize: 0,
    trend: [],
    comparison: [],
    distribution: [0, 0, 0, 0, 0],
    submissions: [0, 0, 0, 0],
    merits: [],
    engagement: [],
    recent: [],
    upcoming: [],
    topLessons: [],
    outstanding: 0,
  };
  const students = new Set<string>(),
    outstanding = new Set<string>(),
    days = new Map<string, number>();
  let total = 0,
    count = 0,
    lessons = 0,
    done = 0,
    expected = 0,
    assigned = 0,
    submitted = 0;
  for (const r of rooms) {
    const active = r.members.filter((m) => m.active);
    active.forEach((m) => students.add(m.id));
    result.requests += r.members.length - active.length;
    const requests = r.members.find((m) => !m.active);
    if (requests)
      result.next.requests ??= {
        room: r.id,
        section: "Students",
        id: requests.id,
      };
    const claims = r.claims.filter((c) => c.status === "pending");
    result.claims += claims.length;
    if (claims.length)
      result.next.claims ??= {
        room: r.id,
        section: "Redemption requests",
        id: claims[0].id,
      };
    let sum = 0,
      n = 0,
      earned = 0;
    const inTerm = (v: { term?: string }) => !f.term || v.term === f.term;
    const quizzes = new Map(
      r.quizzes
        .filter((q) => inTerm(q) && (!f.type || f.type === (q.type || "Quiz")))
        .map((q) => [q.id, q]),
    );
    const attempts = new Map<string, Room["attempts"]>();
    for (const a of r.attempts)
      if (
        a.score !== undefined &&
        a.submitted &&
        a.submitted >= from &&
        a.submitted < to
      ) {
        const list = attempts.get(a.quiz) || [];
        list.push(a);
        attempts.set(a.quiz, list);
      }
    for (const q of quizzes.values()) {
      if (!q.final && q.end <= now) {
        result.finalize++;
        result.next.finalize ??= {
          room: r.id,
          section: "Assessments",
          id: q.id,
        };
      }
      if (q.end > now) {
        result.upcoming.push({
          room: r.id,
          id: q.id,
          time: q.start && q.start > now ? q.start : q.end,
          title: r.name + " · " + q.title,
        });
        if ((q.start || 0) <= now) {
          result.active++;
          result.next.active ??= {
            room: r.id,
            section: "Assessments",
            id: q.id,
          };
        }
      }
      const rows = attempts.get(q.id) || [];
      const possible=totalPoints(q.questions);
      if (!possible) continue;
      if (
        rows.length ||
        (q.end >= from && (q.start || 0) < to && (q.start || 0) <= now)
      ) {
        expected += active.length;
        active.forEach((m) => {
          if (!rows.some((a) => a.student === m.id)) outstanding.add(m.id);
        });
      }
      if (!rows.length) continue;
      let score = 0,
        time = 0;
      for (const a of rows) {
        const ratio = a.score! / possible;
        score += ratio;
        time = Math.max(time, a.submitted!);
        result.distribution[
          ratio < 0.6
            ? 0
            : ratio < 0.7
              ? 1
              : ratio < 0.8
                ? 2
                : ratio < 0.9
                  ? 3
                  : 4
        ]++;
      }
      sum += score;
      n += rows.length;
      result.trend.push({
        time,
        title: r.name + " · " + q.title,
        average: percent(score, rows.length)!,
      });
      result.recent.push({
        room: r.id,
        title: q.title + " submitted",
        time,
        tab: "Assessments",
        section: "Assessments",
        id: q.id,
      });
    }
    for (const l of r.lessons.filter(inTerm)) {
      lessons += active.length;
      done += l.done.length;
      result.topLessons.push({
        room: r.id,
        id: l.id,
        title: r.name + " · " + l.title,
        count: l.done.length,
      });
      active.forEach((m) => {
        if (!l.done.includes(m.id)) outstanding.add(m.id);
      });
    }
    for (const t of r.tasks.filter((t) => !t.draft && inTerm(t))) {
      assigned += active.length;
      submitted += t.work.length;
      const work = new Map(t.work.map((w) => [w.student, w]));
      for (const m of active) {
        const w = work.get(m.id);
        if (!w) outstanding.add(m.id);
        result.submissions[
          w
            ? t.due && w.submitted && w.submitted > t.due
              ? 2
              : 0
            : t.due && now > t.due
              ? 3
              : 1
        ]++;
        if (w && w.grade === undefined) {
          result.pending++;
          result.next.pending ??= {
            room: r.id,
            section: "Activities",
            id: t.id,
            student: w.student,
          };
        }
        if (w?.submitted)
          result.recent.push({
            room: r.id,
            title: t.title + " submitted",
            time: w.submitted,
            tab: "Activities",
            section: "Activities",
            id: t.id,
            student: w.student,
          });
      }
    }
    for (const e of r.ledger) {
      result.available += e.amount - e.reserved;
      if (e.amount < 0) result.redeemed -= e.amount;
      if (
        e.time < from ||
        e.time >= to ||
        e.amount <= 0 ||
        ((f.term || f.type) && !quizzes.has(e.ref))
      )
        continue;
      earned += e.amount;
      const key = localTime(e.time).slice(0, 10);
      days.set(key, (days.get(key) || 0) + e.amount);
      result.recent.push({
        room: r.id,
        title: "Merit awarded",
        time: e.time,
        tab: "Rewards",
        section: "Grades",
        id: e.student,
      });
    }
    total += sum;
    count += n;
    result.earned += earned;
    result.comparison.push({ name: r.name, average: percent(sum, n), earned });
  }
  result.average = percent(total, count);
  result.students = students.size;
  result.outstanding = outstanding.size;
  result.engagement = [
    { name: "Lessons", rate: percent(done, lessons) },
    { name: "Assessments", rate: percent(count, expected) },
    { name: "Activities", rate: percent(submitted, assigned) },
  ];
  result.merits = Array.from(days, ([date, earned]) => ({ date, earned })).sort(
    (a, b) => a.date.localeCompare(b.date),
  );
  result.recent = result.recent.sort((a, b) => b.time - a.time).slice(0, 8);
  result.trend.sort((a, b) => a.time - b.time);
  result.upcoming = result.upcoming.sort((a, b) => a.time - b.time).slice(0, 5);
  result.topLessons = result.topLessons
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  return result;
}
export async function analytics(api: Router) {
  const collection = mongoose.connection.db!.collection("rooms");
  await collection.createIndex({
    "data.owner": 1,
    "data.year": 1,
    "data.semester": 1,
  });
  api.get("/analytics/dashboard", async (req, res) => {
    const u = res.locals.user;
    check(u.teacher);
    const f = filters.parse(req.query);
    const match: Record<string, string> = { "data.owner": u.id };
    if (f.room) match["data.id"] = f.room;
    if (f.year) match["data.year"] = f.year;
    if (f.semester) match["data.semester"] = f.semester;
    if (f.room)
      check(
        await collection.findOne(
          { "data.owner": u.id, "data.id": f.room },
          { projection: { _id: 1 } },
        ),
        "Classroom unavailable.",
      );
    const rows = await collection
      .aggregate<Room>([
        { $match: match },
        { $replaceWith: "$data" },
        {
          $project: {
            _id: 0,
            id: 1,
            name: 1,
            "members.id": 1,
            "members.active": 1,
            "lessons.id": 1,
            "lessons.done": 1,
            "lessons.term": 1,
            "lessons.title": 1,
            "tasks.id": 1,
            "tasks.title": 1,
            "tasks.draft": 1,
            "tasks.due": 1,
            "tasks.term": 1,
            "tasks.work.student": 1,
            "tasks.work.submitted": 1,
            "tasks.work.grade": 1,
            "claims.status": 1,
            "claims.id": 1,
            ledger: 1,
            quizzes: {
              $map: {
                input: "$quizzes",
                as: "q",
                in: {
                  id: "$$q.id",
                  title: "$$q.title",
                  type: "$$q.type",
                  term: "$$q.term",
                  start: "$$q.start",
                  end: "$$q.end",
                  final: "$$q.final",
                  questions: { $map:{input:"$$q.questions",as:"question",in:{points:{$ifNull:["$$question.points",1]}}} },
                },
              },
            },
            attempts: {
              $filter: {
                input: "$attempts",
                as: "a",
                cond: { $isNumber: "$$a.score" },
              },
            },
          },
        },
        { $unset: ["attempts.answers", "attempts.choices", "attempts.order"] },
      ])
      .toArray();

    res.json(summarize(rows, f));
  });
}
