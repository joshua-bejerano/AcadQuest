import { localTime, statusOf } from "./access.ts";
import type { Room } from "./index.ts";

// Only active memberships include course content in the student API.
export function studentTasks(active: Room[], now: number, taskView?: string) {
  const jobs = active
    .flatMap((room) => [
      ...room.quizzes.map((q) => {
        const a = room.attempts.find((x) => x.quiz === q.id);
        return {
          room,
          id: q.id,
          title: q.title,
          kind: "Quiz",
          category: q.type === "Exam" ? "Exams" : "Quizzes",
          state:
            a?.score !== undefined
              ? "Completed"
              : (a?.until ?? q.end) <= now
                ? "Overdue"
                : a
                  ? "In progress"
                  : "Upcoming",
          due: a?.until ?? q.end,
          detail: localTime(a?.until ?? q.end).slice(5, 10),
          access: statusOf(q, now),
        };
      }),
      ...room.tasks.map((t) => ({
        room,
        id: t.id,
        title: t.title,
        kind: "Activity",
        category: "Activities",
        due: t.due || t.end || 0,
        access: statusOf(t, now),
        state: t.work.length
          ? "Completed"
          : statusOf(t, now) === "Closed" || (t.due && t.due <= now)
            ? "Overdue"
            : "Upcoming",
        detail: t.work.length
          ? "Submitted"
          : t.due
            ? localTime(t.due).slice(5, 10)
            : "Activity",
      })),
    ])
    .filter((item) => !taskView || item.category === taskView);
  const upcoming = jobs
    .filter((x) => x.state === "Upcoming")
    .sort((a, b) => (a.due || Infinity) - (b.due || Infinity));
  const endOfWeek = new Date(localTime(now).slice(0, 10) + "T00:00:00Z");
  endOfWeek.setUTCDate(
    endOfWeek.getUTCDate() + ((7 - endOfWeek.getUTCDay()) % 7),
  );
  const sunday = endOfWeek.toISOString().slice(0, 10);
  const today = (d: number) =>
    localTime(d).slice(0, 10) === localTime(now).slice(0, 10);

  const groupFor = (item: (typeof jobs)[number]) =>
    item.state !== "Upcoming"
      ? item.state
      : today(item.due)
        ? "Today"
        : item.due > 0 && localTime(item.due).slice(0, 10) <= sunday
          ? "This Week"
          : item.state;
  return { jobs, upcoming, today, groupFor };
}
export type StudentTask = ReturnType<typeof studentTasks>["jobs"][number];
