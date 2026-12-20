import { attendanceTarget } from "./search";
import { useMemo, useState } from "react";
import type { AttendanceStatus, ClassSlot, Room } from "./index";
import {
  academicDate,
  attendanceCounts,
  daySessions,
  lastClassDate,
  slotTime,
  weekdayOf,
  weekdays,
} from "./attendance";

type Roll = Record<string, AttendanceStatus>;
type Draft = {
  slot: ClassSlot;
  version: number | null;
  students: string[];
  values: Roll;
};

export function useAttendance(room: Room, target?: string) {
  const slots = useMemo(
    () =>
      [...(room.schedule || [])].sort(
        (a, b) => a.day - b.day || a.start.localeCompare(b.start),
      ),
    [room.schedule],
  );
  const [initial] = useState(() => attendanceTarget(room, target));
  const [date, setDate] = useState(() => initial?.date || lastClassDate(slots));
  const [slotId, setSlot] = useState(initial?.slot || "");
  const [draft, setDraft] = useState<Draft>();
  const [reviewing, review] = useState(false);
  const [records, showRecords] = useState(false);
  const [historyDate, filterDate] = useState("");
  const [historyStudent, filterStudent] = useState("");
  const sessions = useMemo(() => daySessions(room, date), [room, date]);
  // Offer actual occurrences, including both times on split-session days.
  // The calendar can jump to any other week.
  const today = academicDate();
  const options = useMemo(() => {
    const dates = new Set([date]);
    for (const s of slots) {
      const recent = lastClassDate([s], today);
      dates.add(recent);
      dates.add(
        new Date(Date.parse(recent) - 7 * 86400000).toISOString().slice(0, 10),
      );
    }
    return [...dates]
      .sort()
      .reverse()
      .flatMap((day) =>
        daySessions(room, day).map((time) => ({
          date: day,
          id: time.id,
          label:
            weekdays[weekdayOf(day)].slice(0, 3) +
            " " +
            day +
            " · " +
            slotTime(time),
        })),
      );
  }, [room, date, today, slots]);
  const slot =
    draft?.slot || sessions.find((s) => s.id === slotId) || sessions[0];
  const selected = options.findIndex(
    (o) => o.date === date && o.id === slot?.id,
  );
  const saved = room.attendance?.find(
    (r) => r.date === date && r.slot.id === slot?.id,
  );
  const names = useMemo(
    () => new Map(room.members.map((m) => [m.id, m.name])),
    [room.members],
  );
  // A saved session owns its original roster. A polling refresh must never
  // replace an instructor's in-progress edits or silently rebase their version.
  const roster = useMemo(
    () =>
      saved
        ? saved.marks.map((m) => m.student)
        : room.members.filter((m) => m.active).map((m) => m.id),
    [saved, room.members],
  );
  const original: Roll = useMemo(
    () =>
      Object.fromEntries(saved?.marks.map((m) => [m.student, m.status]) || []),
    [saved],
  );
  const enrolled = useMemo(() => new Set(roster), [roster]);
  const students = draft?.students || roster;
  const values = draft?.values || original;
  const marks = students
    .filter((id) => values[id])
    .map((student) => ({ student, status: values[student] }));
  const remaining = students.length - marks.length;
  const counts = attendanceCounts(marks);
  const stale =
    !!draft &&
    (draft.version !== (saved?.updatedAt ?? null) ||
      !sessions.some(
        (s) =>
          s.id === draft.slot.id &&
          s.start === draft.slot.start &&
          s.end === draft.slot.end,
      ) ||
      students.length !== roster.length ||
      students.some((id) => !enrolled.has(id)));
  const history = useMemo(
    () =>
      (room.attendance || [])
        .filter((r) => !historyDate || r.date === historyDate)
        .map((r) =>
          historyStudent
            ? {
                ...r,
                marks: r.marks.filter((m) => m.student === historyStudent),
              }
            : r,
        )
        .filter((r) => r.marks.length)
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            b.slot.start.localeCompare(a.slot.start),
        ),
    [room.attendance, historyDate, historyStudent],
  );
  const totals = useMemo(
    () => attendanceCounts(history.flatMap((r) => r.marks)),
    [history],
  );

  function reset() {
    setDraft(undefined);
    review(false);
  }
  function select(nextDate: string, id = "") {
    reset();
    showRecords(false);
    setDate(nextDate);
    setSlot(id);
  }
  function change(next: Roll) {
    if (!slot || stale) return;
    if (students.every((id) => next[id] === original[id])) return reset();
    setDraft({
      slot,
      students,
      version: saved?.updatedAt ?? null,
      values: next,
    });
  }
  function mark(student: string, status: AttendanceStatus) {
    change({ ...values, [student]: status });
  }
  function bulk(status: AttendanceStatus) {
    const all = Object.fromEntries(students.map((id) => [id, status]));
    change(remaining ? { ...all, ...values } : all);
  }
  const payload =
    draft && reviewing && !remaining && !stale
      ? { date, slotId: draft.slot.id, expectedUpdatedAt: draft.version, marks }
      : undefined;
  const progress = remaining
    ? remaining + " unmarked"
    : draft
      ? "Unsaved changes"
      : saved
        ? "Saved · " + new Date(saved.updatedAt).toLocaleString()
        : "";
  return {
    progress,
    canReview: !!draft && !stale && !remaining,
    slots,
    date,
    slot,
    options,
    selected,
    saved,
    names,
    students,
    values,
    remaining,
    counts,
    dirty: !!draft,
    stale,
    reviewing,
    review,
    records,
    showRecords,
    historyDate,
    filterDate,
    historyStudent,
    filterStudent,
    history,
    totals,
    reset,
    select,
    mark,
    bulk,
    payload,
  };
}
