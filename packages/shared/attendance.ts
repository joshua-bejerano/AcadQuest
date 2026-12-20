import type { AttendanceStatus, ClassSlot, Room } from "./index";
import { academicZone } from "./access.ts";

export const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const attendanceStatuses = [
  "Present",
  "Absent",
  "Late",
  "Excused",
] as const;

export function academicDate(now = Date.now()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: academicZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return values.year + "-" + values.month + "-" + values.day;
}

export function weekdayOf(date: string) {
  return new Date(date + "T00:00:00Z").getUTCDay();
}

export function slotTime(slot: ClassSlot) {
  const format = (time: string) => {
    const [hour, minute] = time.split(":");
    return (
      (Number(hour) % 12 || 12) +
      ":" +
      minute +
      (Number(hour) < 12 ? " AM" : " PM")
    );
  };
  return format(slot.start) + " – " + format(slot.end);
}

export function slotIssue(slots: ClassSlot[], next: ClassSlot) {
  const valid = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (
    !valid.test(next.start) ||
    !valid.test(next.end) ||
    next.start >= next.end
  )
    return "Enter a valid start and a later end time.";
  if (
    slots.some(
      (s) => s.day === next.day && s.start < next.end && s.end > next.start,
    )
  )
    return "This time overlaps another session for this class.";
  return "";
}

export function lastClassDate(slots: ClassSlot[], today = academicDate()) {
  if (!slots.length) return today;
  const day = weekdayOf(today);
  const daysBack = Math.min(...slots.map((slot) => (day - slot.day + 7) % 7));
  return new Date(Date.parse(today) - daysBack * 86400000)
    .toISOString()
    .slice(0, 10);
}

// Keep archived sessions available for corrections even after a schedule change.
export function daySessions(room: Room, date: string) {
  const slots = (room.attendance || [])
    .filter((r) => r.date === date)
    .map((r) => r.slot);
  for (const slot of room.schedule || []) {
    if (
      slot.day === weekdayOf(date) &&
      !slots.some((s) => s.id === slot.id || s.start === slot.start)
    )
      slots.push(slot);
  }
  return slots.sort((a, b) => a.start.localeCompare(b.start));
}

export function attendanceCounts(marks: { status: AttendanceStatus }[]) {
  const counts = { Present: 0, Absent: 0, Late: 0, Excused: 0 };
  for (const { status } of marks) counts[status]++;
  return counts;
}

export function attendanceReport(
  room: Room,
  format: "xlsx" | "pdf",
  date: string,
  student: string,
) {
  const query = new URLSearchParams();
  if (date) query.set("date", date);
  if (student) query.set("student", student);
  return {
    path:
      "attendance/" +
      room.id +
      "/export." +
      format +
      (query.toString() ? "?" + query : ""),
    mime:
      format === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    name: "acadquest-attendance." + format,
  };
}
