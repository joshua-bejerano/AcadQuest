export type WindowDates = {
  publishedAt?: number;
  start?: number;
  end?: number;
  draft?: boolean;
  hidden?: boolean;
};
export type Material = {
  file?: string;
  fileName?: string;
  fileHidden?: boolean;
};
export let academicZone = "Asia/Manila";
function formatter(zone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
let fmt = formatter(academicZone);
export function setAcademicZone(zone?: string | null) {
  if (zone && zone !== academicZone) {
    fmt = formatter(zone);
    academicZone = zone;
  }
}
export function localTime(value?: number) {
  if (!value) return "";
  const p = Object.fromEntries(
    fmt.formatToParts(value).map((x) => [x.type, x.value]),
  );
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}
export function displayTime(value?: number) {
  return value
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: academicZone,
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(value) +
        " · " +
        academicZone
    : "";
}
export function fromLocal(value?: string) {
  if (!value) return undefined;
  value = value.trim().replace(/[ t]/, "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN;
  const local = Date.parse(value + "Z");
  if (!Number.isFinite(local)) return NaN;
  let ms = local;
  for (let i = 0; i < 3; i++) {
    const text = localTime(ms);
    if (text === value) return ms;
    ms += local - Date.parse(text + "Z");
  }
  return NaN;
}
export function dateError(value?: string) {
  return value && !(Number(fromLocal(value)) > 0)
    ? "Choose a valid date and time in " + academicZone + "."
    : "";
}
export function rangeError(start?: string, end?: string) {
  return (
    dateError(start) ||
    dateError(end) ||
    (start && end && Number(fromLocal(end)) <= Number(fromLocal(start))
      ? "Closing time must be later than opening time."
      : "")
  );
}
export function statusOf(item: WindowDates, now = Date.now()) {
  if (item.draft) return "Draft";
  if (item.end != null && now >= item.end) return "Closed";
  return item.start && now < item.start ? "Scheduled" : "Available";
}
export function lessonDate(item: WindowDates, now = Date.now()) {
  if (item.draft) return "Draft";
  if (item.start && item.start > now) return "Scheduled for " + displayTime(item.start);
  return item.publishedAt ? "Published " + displayTime(item.publishedAt)
    : item.start ? "Available since " + displayTime(item.start) : "Publication date unavailable";
}

export function lessonLabel(item: WindowDates, now = Date.now()) {
  const date = lessonDate(item, now);
  if (item.draft || statusOf(item, now) === "Scheduled") return date;
  return [date, item.end && windowLabel(item, now)].filter(Boolean).join(" · ");
}

export function windowLabel(item: WindowDates, now = Date.now()) {
  const state = statusOf(item, now);
  return (
    state +
    (state === "Scheduled"
      ? " · Opens " + displayTime(item.start)
      : state === "Available" && item.end
        ? " · Closes " + displayTime(item.end)
        : "")
  );
}
export function scheduleError(start?: string, end?: string, due?: string) {
  return (
    rangeError(start, end) ||
    dateError(due) ||
    (due && start && Number(fromLocal(due)) < Number(fromLocal(start))
      ? "Deadline cannot precede opening time."
      : "")
  );
}
export function scheduleValues(data: {
  start?: string;
  end?: string;
  due?: string;
}) {
  const error = scheduleError(data.start, data.end, data.due);
  if (error) throw Error(error);
  return {
    start: fromLocal(data.start),
    end: fromLocal(data.end),
    due: fromLocal(data.due),
  };
}
export function scheduleFields(item?: WindowDates & { due?: number }) {
  return {
    start: localTime(item?.start),
    end: localTime(item?.end),
    due: localTime(item?.due),
  };
}
