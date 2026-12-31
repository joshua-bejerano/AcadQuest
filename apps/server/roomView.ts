import {answerReview} from "../../packages/shared/identification.ts";
import type { Room } from "../../packages/shared/index.ts";
import { statusOf, type Material } from "../../packages/shared/access.ts";

// Only pass fresh query results here. Remove private fields before serialization.
export function roomView(
  r: Room,
  user: string,
  instructors: Map<string, string>,
) {
  if (r.owner === user) return r;
  const enrolled = r.members.filter((m) => m.active);
  r.members = r.members.filter((m) => m.id === user);
  delete r.attendance;
  if (!r.members[0]?.active)
    return { id: r.id, name: r.name, members: r.members };
  const totals = new Map<string, number>();
  for (const e of r.ledger)
    if (e.amount > 0)
      totals.set(e.student, (totals.get(e.student) || 0) + e.amount);
  r.leaderboard = enrolled
    .map((m, i) => ({
      self: m.id === user,
      name: m.id === user ? "You" : "Learner " + (i + 1),
      earned: totals.get(m.id) || 0,
    }))
    .sort((a, b) => b.earned - a.earned);
  r.instructor = instructors.get(r.owner);
  r.code = "";
  r.lessons = r.lessons.filter((l) => !l.hidden && !l.draft);
  r.tasks = r.tasks.filter((t) => !t.hidden && !t.draft);
  r.quizzes = r.quizzes.filter((q) => !q.hidden && !q.draft);
  const visibleQuizzes = new Set(r.quizzes.map((q) => q.id));
  r.attempts = r.attempts.filter(
    (a) => a.student === user && visibleQuizzes.has(a.quiz),
  );
  r.ledger = r.ledger.filter((a) => a.student === user);
  for (const entry of r.ledger)
    if (entry.amount > 0 && !visibleQuizzes.has(entry.ref)) entry.ref = "";
  r.claims = r.claims.filter((a) => a.student === user);
  const now = Date.now();
  function redactFile(item: Material, locked: boolean) {
    if (locked || item.fileHidden) {
      delete item.file;
      delete item.fileName;
    }
    delete item.fileHidden;
  }
  for (const l of r.lessons) {
    l.done = l.done.filter((x) => x === user);
    const locked = statusOf(l, now) !== "Available";
    if (locked) l.body = "";
    if(locked||l.fileHidden)delete l.videoUrl;
    if (locked || l.fileHidden) delete l.supplements;
    redactFile(l, locked);
  }
  for (const t of r.tasks) {
    const locked = statusOf(t, now) !== "Available";
    if (locked) {
      delete t.instructions;
      delete t.criteria;
    }
    redactFile(t, locked);
    t.work = t.work.filter((w) => w.student === user);
    for (const w of t.work) redactFile(w, locked);
  }

  const activeAttempts = new Set(
    r.attempts
      .filter((a) => a.score === undefined && a.until > now)
      .map((a) => a.quiz),
  );
  return {
    ...r,
    quizzes: r.quizzes.map((q) => {
      const accessible =
        statusOf(q, now) === "Available" && activeAttempts.has(q.id);
      const submitted=r.attempts.find(a=>a.quiz===q.id&&a.score!==undefined);
      if(submitted && (!q.start || now >= q.start) && (q.final || now >= q.end))submitted.review=submitted.order.map(i=>answerReview(q.questions[i],submitted,i));
      redactFile(q, !accessible);
      return {
        ...q,
        questionCount: q.questions.length,
        fileName: undefined,
        questions: accessible
          ? q.questions.map(({ prompt, choices,kind,points,caseSensitive }) => ({ prompt, choices,points,caseSensitive,...(kind&&{kind}) }))
          : [],
      };
    }),
  };
}
