import { localTime, dateError } from "./access.ts";
// Both clients use the same limits as the account and classroom endpoints.
export function credentialIssue(key: string, value: string) {
  if (key === "name" && (!value.trim() || value.trim().length > 100))
    return "Enter your full name (up to 100 characters).";
  if (key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()))
    return "Enter a valid email address.";
  if (key === "password") {
    if (!value) return "Enter your password.";
    if (value.length < 10) return "Use at least 10 characters.";
    if (new TextEncoder().encode(value).length > 72)
      return "Use a shorter password (up to 72 bytes).";
  }
  return "";
}

export const optionalFields = [
  "year",
  "semester",
  "instructions",
  "criteria",
  "due",
  "term",
  "start",
  "end",
  "draft",
  "file",
];
export function fieldLimit(key: string) {
  if (key === "displayName") return 100;
  if (key === "name") return 180;
  if (key === "semester" || key === "year" || key === "section") return 30;
  return 5000;
}

export function fieldIssue(key: string, value: string, caption = key) {
  if (!value.trim() && !optionalFields.includes(key)) {
    if (key === "name") return "Classroom name is required.";
    return "Enter " + caption.toLowerCase() + ".";
  }
  if (
    ["cost", "minutes", "seconds"].includes(key) &&
    (!Number.isInteger(+value) || +value < 1 || +value > 100000)
  )
    return "Enter a whole number from 1 to 100,000.";
  if (key === "pass" && !(+value >= 0 && +value <= 100))
    return "Enter a percentage from 0 to 100.";
  if (key === "grade" && !(+value >= 0 && +value <= 100))
    return "Enter a grade from 0 to 100.";
  if (["start", "end", "due"].includes(key)) return dateError(value);
  const max = fieldLimit(key);
  return value.length > max ? "Use at most " + max + " characters." : "";
}

export function academicPeriods(key: "year" | "semester", current?: string) {
  const year = Number(localTime(Date.now()).slice(0, 4));
  const options =
    key === "year"
      ? Array.from(
          { length: 16 },
          (_, i) => year + 2 - i + "–" + (year + 3 - i),
        )
      : ["First", "Second", "Third", "Summer", "Full year"];
  return current && !options.includes(current)
    ? [current, ...options]
    : options;
}
