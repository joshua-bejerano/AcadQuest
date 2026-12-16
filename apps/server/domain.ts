import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  wallet,
  type Room,
  type Attempt,
  type Quiz,
} from "../../packages/shared/index.ts";
export class Invalid extends Error {}
export function check(x: unknown, msg = "Action unavailable"): asserts x {
  if (!x) throw new Invalid(msg);
}
const str = z.string().trim().min(1).max(5000),
  positive = z.coerce.number().int().positive().max(100000);
function shuffle(n: number) {
  let a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i; i--) {
    let j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function grade(a: Attempt, q: Quiz, now: number) {
  a.score = a.tie = 0;
  q.questions.forEach((p, i) => {
    if (a.answers[i] === p.key) {
      a.score!++;
      if (p.tie) a.tie!++;
    }
  });
  a.submitted = now;
}
export function expire(r: Room, now = Date.now()) {
  let changed = false;
  for (let a of r.attempts)
    if (a.score === undefined && now >= a.until) {
      grade(
        a,
        r.quizzes.find((q) => q.id === a.quiz)!,
        now,
      );
      changed = true;
    }
  return changed;
}
export function act(
  r: Room,
  user: { id: string; name: string; teacher: boolean },
  op: string,
  b: Record<string, unknown>,
  now = Date.now(),
) {
  const u = user.id,
    t = r.owner === u,
    id = randomUUID(),
    target = b.id;
  const member = r.members.find((m) => m.id === u);
  if (op === "join") {
    check(!user.teacher && !member && b.code === r.code);
    r.members.push({ id: u, name: user.name, active: false });
    return;
  }
  check(t || member?.active);
  expire(r, now);
  const q = r.quizzes.find((x) => x.id === target),
    a = r.attempts.find((x) => x.quiz === target && x.student === u),
    c = r.claims.find((x) => x.id === target),
    task = r.tasks.find((x) => x.id === target);
  function entry(
    student: string,
    amount: number,
    reserved: number,
    ref: string,
  ) {
    r.ledger.push({ student, amount, reserved, ref, time: now });
  }
  if (t) {
    switch (op) {
      case "approveStudent": {
        const m = r.members.find((m) => m.id === target);
        check(m);
        m.active = true;
        return;
      }
      case "lesson":
        r.lessons.push({
          id,
          title: str.parse(b.title),
          body: str.parse(b.body),
          done: [],
        });
        return;
      case "activity":
        r.tasks.push({ id, title: str.parse(b.title), work: [] });
        return;
      case "grade": {
        const w = task?.work.find((x) => x.student === b.student);
        check(w);
        w.grade = z.coerce.number().min(0).max(100).parse(b.grade);
        w.feedback = str.parse(b.feedback);
        return;
      }
      case "reward":
        r.rewards.push({
          id,
          title: str.parse(b.title),
          cost: positive.parse(b.cost),
        });
        return;
      case "quiz": {
        const questions = z
          .array(
            z
              .object({
                prompt: str,
                choices: z.array(str).min(2).max(10),
                key: z.number().int().nonnegative(),
                tie: z.boolean().default(false),
              })
              .refine((x) => x.key < x.choices.length),
          )
          .min(1)
          .max(100)
          .parse(b.questions);
        r.quizzes.push({
          id,
          title: str.parse(b.title),
          questions,
          seconds: positive.parse(b.seconds),
          pass: z.coerce.number().min(0).max(100).parse(b.pass),
          end: now + positive.parse(b.minutes) * 60000,
          final: false,
        });
        return;
      }
      case "close":
        check(q && !q.final);
        q.end = Math.min(q.end, now);
        for (let x of r.attempts)
          if (x.quiz === target) x.until = Math.min(now, x.until);
        expire(r, now);
        return;
      case "finalize": {
        check(q && !q.final && now >= q.end);
        const compare = (x: Attempt, y: Attempt) =>
          y.score! - x.score! || y.tie! - x.tie!;
        const ranked = r.attempts
          .filter(
            (x) =>
              x.quiz === target &&
              x.score! * 100 >= q.pass * q.questions.length,
          )
          .sort(compare);
        check(
          !ranked[3] || compare(ranked[2], ranked[3]) !== 0,
          "Unresolved tie at third place",
        );
        for (let x of ranked.slice(0, 3)) entry(x.student, 1, 0, q.id);
        q.final = true;
        return;
      }
      case "approve":
      case "reject":
        check(c?.status === "pending");
        entry(c.student, op === "approve" ? -c.cost : 0, -c.cost, c.id);
        if (op === "approve") {
          c.status = "approved";
          c.voucher = id;
          c.expires = now + 30 * 86400000;
        } else c.status = "rejected";
        return;
      case "consume":
        check(
          c?.status === "approved" &&
            c.expires > now &&
            b.voucher === c.voucher,
        );
        c.record = str.parse(b.record);
        c.status = "used";
        return;
    }
  } else {
    switch (op) {
      case "complete": {
        let l = r.lessons.find((x) => x.id === target);
        check(l && !l.done.includes(u));
        l.done.push(u);
        return;
      }
      case "turnIn":
        check(task && !task.work.some((w) => w.student === u));
        task.work.push({ student: u, text: str.parse(b.text) });
        return;
      case "start":
        check(q && !a && q.end > now);
        r.attempts.push({
          student: u,
          quiz: q.id,
          order: shuffle(q.questions.length),
          choices: q.questions.map((p) => shuffle(p.choices.length)),
          until: Math.min(q.end, now + q.seconds * 1000),
          answers: {},
          version: 0,
        });
        return;
      case "answer":
      case "submit": {
        check(
          q && a && a.score === undefined && a.version === b.version,
          "Reload your latest attempt",
        );
        if (op === "submit") grade(a, q, now);
        else {
          const i = z.number().int().nonnegative().parse(b.question),
            j = z.number().int().nonnegative().parse(b.choice);
          check(a.choices[i]?.includes(j));
          a.answers[i] = j;
          a.version++;
        }
        return;
      }
      case "request": {
        const x = r.rewards.find((x) => x.id === target);
        check(x && wallet(r, u).available >= x.cost, "Insufficient points");
        r.claims.push({
          id,
          student: u,
          title: x.title,
          cost: x.cost,
          status: "pending",
          expires: 0,
        });
        entry(u, 0, x.cost, id);
        return;
      }
      case "cancel":
        check(c?.student === u && c.status === "pending");
        c.status = "cancelled";
        entry(u, 0, -c.cost, c.id);
        return;
    }
  }
  throw new Invalid("Action unavailable");
}
