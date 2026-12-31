import {gradingFields} from "./questionFields.ts";
import {answerReview,completeQuestion,totalPoints} from "../../packages/shared/identification.ts";
import {
  statusOf,
  type WindowDates,
  type Material,
} from "../../packages/shared/access.ts";
import { attendanceStatuses, slotIssue } from "../../packages/shared/attendance.ts";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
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
  numeric = z.union([z.number(), z.string().trim().min(1)]).transform(Number),
  positive = numeric.pipe(z.number().int().positive().max(100000)),
  percentage = numeric.pipe(z.number().min(0).max(100)),
  deadline = z.number().int().positive().max(8640000000000000).optional();
export function accessWindow(input: Record<string, unknown>) {
  const start = deadline.parse(input.start),
    end = deadline.parse(input.end);
  check(
    !start || !end || end > start,
    "Closing time must be later than opening time.",
  );
  return { start, end };
}
function activityDates(b: Record<string, unknown>) {
  const dates = accessWindow(b),
    due = deadline.parse(b.due);
  check(
    !dates.start || !due || due >= dates.start,
    "Deadline cannot precede opening time.",
  );
  const details = z
    .object({
      instructions: z.string().trim().max(5000).optional(),
      criteria: z.string().trim().max(5000).optional(),
    })
    .parse(b);
  return { ...dates, due, ...details };
}
export function setVisibility(
  item: WindowDates & Material,
  input: Record<string, unknown>,
) {
  const hidden = z.boolean().parse(input.hidden);
  if (input.scope === "file") {
    check(item.file, "Attachment unavailable.");
    item.fileHidden = hidden;
  } else {
    check(input.scope === "content" && !input.student);
    item.hidden = hidden;
  }
}
export function checkAccess(item: WindowDates, now = Date.now()) {
  check(
    !item.hidden && statusOf(item, now) === "Available",
    "This resource is outside its access period.",
  );
}
function shuffle(n: number) {
  let a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    let j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function grade(a: Attempt, q: Quiz, now: number) {
  a.possible = totalPoints(q.questions);
  a.score = a.tie = 0;
  q.questions.forEach((p, i) => {
    const review=answerReview(p,a,i);
    a.score=Number(((a.score??0)+review.earned).toFixed(6));
    if (review.correct) {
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
    check(!user.teacher && b.code === r.code);
    check(
      !member,
      member?.active
        ? "You are already enrolled in this classroom."
        : "Your enrollment request is awaiting approval.",
    );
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
  const term = z
    .enum(["Preliminary", "Midterm", "Prefinal", "Final"])
    .optional()
    .parse(b.term);
  if (t) {
    switch (op) {
      case "deleteClass":
        return;
      case "deleteLesson":
        check(
          r.lessons.some((x) => x.id === target),
          "Lesson unavailable.",
        );
        r.lessons = r.lessons.filter((x) => x.id !== target);
        return;
      case "deleteQuiz":
        check(q, "Assessment unavailable.");
        r.quizzes = r.quizzes.filter((x) => x.id !== target);
        r.attempts = r.attempts.filter((x) => x.quiz !== target);
        r.ledger = r.ledger.filter((x) => x.ref !== target);
        return;
      case "deleteExam":
        check(q, "Exam unavailable.");
        r.quizzes = r.quizzes.filter((x) => x.id !== target);
        r.attempts = r.attempts.filter((x) => x.quiz !== target);
        r.ledger = r.ledger.filter((x) => x.ref !== target);
        return;
      case "deleteActivity":
        check(task, "Activity unavailable.");
        r.tasks = r.tasks.filter((x) => x.id !== target);
        return;
      case "scheduleSlots": {
        const slots = z
          .array(
            z
              .object({
                id: z.string().uuid(),
                day: z.number().int().min(0).max(6),
                start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
                end: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
              })
              .refine((slot) => slot.start < slot.end),
          )
          .max(14)
          .parse(b.slots);
        check(new Set(slots.map((slot) => slot.id)).size === slots.length);
        const previous = r.schedule || [];
        if (b.previousIds !== undefined) {
          const ids = z.array(z.string()).parse(b.previousIds);
          check(
            ids.length === previous.length &&
              previous.every((s) => ids.includes(s.id)),
            "The schedule changed. Refresh before editing it again.",
          );
        }
        for (const [i, slot] of slots.entries()) {
          const issue = slotIssue(slots.slice(0, i), slot);
          check(!issue, issue);
          const original =
            previous.find((s) => s.id === slot.id) ||
            r.attendance?.find((a) => a.slot.id === slot.id)?.slot;
          check(
            !original ||
              (slot.start === original.start &&
                slot.end === original.end &&
                slot.day === original.day),
            "Remove the old time before adding a new one.",
          );
        }
        r.schedule = slots;
        return;
      }
      case "saveAttendance": {
        const date = z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .refine((value) => {
            const parsed = new Date(value + "T00:00:00Z");
            return (
              !Number.isNaN(parsed.getTime()) &&
              parsed.toISOString().slice(0, 10) === value
            );
          })
          .parse(b.date);
        const history = (r.attendance ||= []);
        const prior = history.find(
          (item) => item.date === date && item.slot.id === b.slotId,
        );
        const slot =
          prior?.slot || r.schedule?.find((item) => item.id === b.slotId);
        check(slot, "Choose a scheduled class time.");
        check(
          new Date(date + "T00:00:00Z").getUTCDay() === slot.day,
          "Choose a date that matches the class schedule.",
        );
        const marks = z
          .array(
            z.object({
              student: z.string().min(1),
              status: z.enum(attendanceStatuses),
            }),
          )
          .min(1)
          .max(500)
          .parse(b.marks);
        const students = prior
          ? prior.marks.map((m) => m.student)
          : r.members.filter((m) => m.active).map((m) => m.id);
        const submitted = new Set(marks.map((m) => m.student));
        check(
          marks.length === students.length &&
            submitted.size === students.length &&
            students.every((id) => submitted.has(id)),
          "Attendance must include each student in this session exactly once.",
        );
        check(
          (b.expectedUpdatedAt ?? null) === (prior?.updatedAt ?? null),
          "This session changed. Refresh and review the saved marks before editing again.",
        );
        if (prior) {
          prior.marks = marks;
          prior.updatedAt = Math.max(now, prior.updatedAt + 1);
        } else {
          check(
            !history.some(
              (item) => item.date === date && item.slot.start === slot.start,
            ),
            "Attendance already exists for this time. Open it in Records.",
          );
          history.push({
            id: date + "_" + slot.id,
            date,
            slot: { ...slot },
            marks,
            updatedAt: now,
          });
        }
        return;
      }
      case "regenerateCode":
        r.code = randomBytes(6).toString("hex");
        return;
      case "visibility": {
        const parent = task || q || r.lessons.find((x) => x.id === target);
        check(parent);
        if (b.student !== undefined) {
          const work = task?.work.find((w) => w.student === b.student);
          check(work && b.scope === "file");
          setVisibility(work, b);
        } else setVisibility(parent, b);
        return;
      }
      case "rename":
        r.name = z.string().trim().min(1).max(180).parse(b.name);
        r.year = z.string().trim().max(30).optional().parse(b.year);
        r.semester = z.string().trim().max(30).optional().parse(b.semester);
        r.section = z.string().trim().max(30).optional().parse(b.section);
        return;
      case "rejectStudent":
        check(r.members.some((m) => m.id === target && !m.active));
        r.members = r.members.filter((m) => m.id !== target);
        return;
      case "retireReward":
        check(r.rewards.some((x) => x.id === target));
        r.rewards = r.rewards.filter((x) => x.id !== target);
        return;
      case "approveStudent": {
        const m = r.members.find((m) => m.id === target);
        check(m);
        m.active = true;
        return;
      }
      case "lesson":
        r.lessons.push({
          ...accessWindow(b),
          id,
          title: str.parse(b.title),
          body: str.parse(b.body),
          term,
          done: [],
        });
        return;
      case "updateActivity":
        check(task, "Activity unavailable.");
        Object.assign(task, activityDates(b));
        if (b.draft !== undefined) {
          check(
            !b.draft || !task.work.length,
            "A submitted activity cannot return to draft.",
          );
          task.draft = z.boolean().parse(b.draft);
        }
        task.title = str.parse(b.title);
        task.term = term;
        return;
      case "updateReward": {
        const reward = r.rewards.find((x) => x.id === target);
        check(reward, "Reward unavailable.");
        reward.title = str.parse(b.title);
        reward.cost = positive.parse(b.cost);
        return;
      }
      case "activity":
        r.tasks.push({
          ...activityDates(b),
          draft: z.boolean().optional().parse(b.draft),
          id,
          title: str.parse(b.title),
          work: [],
          term,
        });
        return;
      case "grade": {
        const w = task?.work.find((x) => x.student === b.student);
        check(w);
        const result = percentage.safeParse(b.grade);
        check(result.success, "Enter a grade from 0 to 100.");
        w.grade = result.data;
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
            z.union([z.object({
              ...gradingFields,prompt:str,kind:z.literal("identification"),accepted:z.array(z.string().trim().min(1).max(500)).min(1).max(20),
              choices:z.array(z.string()).max(0).default([]),key:z.literal(-1).default(-1),tie:z.boolean().default(false)
            }).refine(completeQuestion,"Enter distinct accepted answers."),z
              .object({
                ...gradingFields,kind:z.undefined().optional(),
                prompt: str,
                choices: z.array(str).min(2).max(10),
                key: z.number().int().nonnegative(),
                tie: z.boolean().default(false),
              })
              .refine((x) => x.key < x.choices.length)]),
          )
          .min(1)
          .max(100)
          .parse(b.questions);
        const dates = accessWindow(b);
        const start = dates.start || now;
        const end = dates.end ?? start + positive.parse(b.minutes) * 60000;
        check(
          end > start && end <= 8640000000000000,
          "Closing time must be later than opening time.",
        );
        r.quizzes.push({
          term,
          start,
          type: z.enum(["Quiz", "Exam"]).default("Quiz").parse(b.type),
          id,
          title: str.parse(b.title),
          questions,
          seconds: positive.parse(b.seconds),
          pass: percentage.parse(b.pass),
          end,
          final: false,
        });
        return;
      }
      case "scheduleQuiz": {
        check(q && !q.final, "Finalized assessments cannot be rescheduled.");
        const { start, end } = accessWindow(b);
        check(end && end > (start ?? now), "Set a closing time after opening.");
        if (r.attempts.some((x) => x.quiz === q.id && x.score === undefined))
          check(!start || start <= now, "Active attempts must keep access.");
        q.start = start ?? now;
        q.end = end;
        for (const attempt of r.attempts)
          if (attempt.quiz === q.id && attempt.score === undefined)
            attempt.until = Math.min(attempt.until, end);
        expire(r, now);
        return;
      }
      case "approveStudents": {
        const ids = z.array(z.string()).min(1).max(100).parse(b.ids);
        const pending = r.members.filter(
          (x) => ids.includes(x.id) && !x.active,
        );
        check(
          pending.length === ids.length,
          "Enrollment changed. Refresh the list.",
        );
        pending.forEach((x) => (x.active = true));
        return;
      }
      case "close":
        check(q && !q.final);
        q.end = Math.min(q.end, now);
        for (let x of r.attempts)
          if (x.quiz === target) x.until = Math.min(now, x.until);
        expire(r, now);
        return;
      case "markAnswer": {
        const attempt=r.attempts.find(x=>x.quiz===target&&x.student===b.student);
        const i=z.number().int().nonnegative().parse(b.question);
        check(q&&!q.final&&q.questions[i]&&attempt?.submitted&&attempt.version===b.version,"Refresh the results before grading.");
        (attempt.overrides??={})[i]=z.boolean().parse(b.correct);
        grade(attempt,q,attempt.submitted);
        attempt.version++;
        return;
      }
      case "finalize": {
        check(q && !q.final && now >= q.end);
        const compare = (x: Attempt, y: Attempt) =>
          y.score! - x.score! || y.tie! - x.tie!;
        const ranked = r.attempts
          .filter(
            (x) =>
              x.quiz === target &&
              x.score! * 100 >= q.pass * totalPoints(q.questions),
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
        checkAccess(l, now);
        l.done.push(u);
        return;
      }
      case "updateWork": {
        check(task);
        checkAccess(task, now);
        const work = task.work.find((w) => w.student === u);
        check(
          work && work.grade === undefined,
          "Graded submissions are locked.",
        );
        work.text = str.parse(b.text);
        work.submitted = now;
        return;
      }
      case "turnIn":
        check(task && !task.work.some((w) => w.student === u));
        checkAccess(task, now);
        task.work.push({ student: u, submitted: now, text: str.parse(b.text) });
        return;
      case "start":
        check(q && !a);
        checkAccess(q, now);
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
        check(q);
        checkAccess(q, now);
        check(
          q && a && a.score === undefined && a.version === b.version,
          "Reload your latest attempt",
        );
        if (op === "submit") grade(a, q, now);
        else {
          const i = z.number().int().nonnegative().parse(b.question);
          check(q.questions[i]);
          if(q.questions[i].kind==="identification"){
            a.answers[i]=z.string().trim().min(1).max(500).parse(b.answer);
          }else{
            const j=z.number().int().nonnegative().parse(b.choice);
            check(a.choices[i]?.includes(j));
            a.answers[i]=j;
          }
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
