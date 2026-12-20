import type { Room } from "./index";
import { normalize } from "./banks.ts";
import { academicDate, slotTime, weekdayOf } from "./attendance.ts";
import { localTime } from "./access.ts";

export type Suggestion<T> = { title: string; detail: string; value: T };
export type Source<T> = (
  query: string,
  signal: AbortSignal,
) => Suggestion<T>[] | Promise<Suggestion<T>[]>;
const recordSections = [
  "Classes",
  "Lessons",
  "Activities",
  "Assessments",
  "Students",
  "Grades",
  "Rewards",
  "Redemption requests",
  "Attendance",
] as const;
export type Destination = {
  room: string;
  section: (typeof recordSections)[number];
  id: string;
  student?: string;
};

// Older dashboard responses only identify the tab and classroom.
export type RecordLink = Partial<Destination> & { tab?: string };
export function recordSection({ section, tab }: RecordLink) {
  return (
    recordSections.find((name) => name === section) ??
    recordSections.find((name) => name === tab) ??
    "Classes"
  );
}
export const resultLimit = 8;
export const searchDelay = 350;

export function localSearch<T>(items: Suggestion<T>[]): Source<T> {
  const index = items.map((item) => ({
    item,
    key: normalize(item.title + " " + item.detail),
  }));
  return (query) => {
    const hits: Suggestion<T>[] = [];
    const partial: Suggestion<T>[] = [];
    for (const { key, item } of index) {
      if (key.startsWith(query)) hits.push(item);
      else if (partial.length < resultLimit && key.includes(query))
        partial.push(item);
      if (hits.length === resultLimit) break;
    }
    return hits.concat(partial).slice(0, resultLimit);
  };
}

export function workspaceSearch(
  rooms: Room[],
  instructor: boolean,
  scope = "Dashboard",
  current?: string,
): Source<Destination> {
  const items: Suggestion<Destination>[] = [];
  const all = scope === "Dashboard";
  for (const r of rooms) {
    if (!instructor && !r.members[0]?.active) continue;
    if (!all && scope !== "Classes" && r.id !== current) continue;
    function add(
      section: Destination["section"],
      id: string,
      title: string,
      label: string = section,
    ) {
      if (all || section === scope)
        items.push({
          title,
          detail:
            section === "Classes"
              ? ["Classroom", r.section, r.year].filter(Boolean).join(" · ")
              : label + " · " + r.name,
          value: { room: r.id, section, id },
        });
    }
    add("Classes", r.id, r.name);
    if (scope === "Classes") continue;
    if (all || scope === "Lessons")
      for (const l of r.lessons)
        if (instructor || (!l.hidden && !l.draft))
          add("Lessons", l.id, l.title);
    if (all || scope === "Assessments")
      for (const q of r.quizzes)
        if (instructor || (!q.hidden && !q.draft))
          add("Assessments", q.id, q.title, q.type || "Assessment");
    if (all || scope === "Activities")
      for (const t of r.tasks)
        if (instructor || (!t.hidden && !t.draft))
          add("Activities", t.id, t.title);
    if (all || scope === "Rewards")
      for (const x of r.rewards) add("Rewards", x.id, x.title);
    if (!instructor) continue;
    if (all || scope === "Students" || scope === "Grades")
      for (const m of r.members) {
        add("Students", m.id, m.name);
        if (scope === "Grades" && m.active) add("Grades", m.id, m.name);
      }
    if (all || scope === "Attendance")
      for (const a of r.attendance || [])
        add("Attendance", a.id, a.date + " · " + slotTime(a.slot));
  }
  return localSearch(items);
}

export function reviewItems(rooms: Room[], now = Date.now()) {
  const rows: Suggestion<Destination>[] = [];
  const date = academicDate(now);
  const time = localTime(now).slice(11, 16);
  for (const r of rooms) {
    const names = new Map(r.members.map((m) => [m.id, m.name]));
    function add(
      section: Destination["section"],
      id: string,
      title: string,
      reason: string,
      student?: string,
    ) {
      rows.push({
        title,
        detail: reason + " · " + r.name,
        value: { section, room: r.id, id, student },
      });
    }
    for (const m of r.members)
      if (!m.active) add("Students", m.id, m.name, "Enrollment request");
    for (const t of r.tasks)
      for (const w of t.work)
        if (w.grade === undefined)
          add(
            "Activities",
            t.id,
            t.title + " · " + (names.get(w.student) || "Student"),
            "Submission to grade",
            w.student,
          );
    for (const q of r.quizzes)
      if (!q.final && q.end <= now)
        add("Assessments", q.id, q.title, "Ready to finalize");
    for (const x of r.claims)
      if (x.status === "pending")
        add(
          "Redemption requests",
          x.id,
          x.title + " · " + (names.get(x.student) || "Student"),
          "Reward request",
        );
    if (r.members.some((m) => m.active))
      for (const slot of r.schedule || [])
        if (
          slot.day === weekdayOf(date) &&
          slot.start <= time &&
          !r.attendance?.some((a) => a.date === date && a.slot.id === slot.id)
        )
          add(
            "Attendance",
            date + "/" + slot.id,
            slotTime(slot),
            "Take attendance today",
          );
  }
  return rows;
}

export function attendanceTarget(room: Room, id?: string) {
  if (!id) return;
  const record = room.attendance?.find((a) => a.id === id);
  if (record) return { date: record.date, slot: record.slot.id };
  const date = academicDate();
  const slot = room.schedule?.find(
    (s) => s.day === weekdayOf(date) && date + "/" + s.id === id,
  );
  if (slot) return { date, slot: slot.id };
}
