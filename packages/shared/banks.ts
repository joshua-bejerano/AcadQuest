import type { Question } from "./index";
export const formats = ["txt", "xml", "xlsx"] as const;
export type Format = (typeof formats)[number];
export const formatNames = { txt: "Aiken", xml: "Moodle XML", xlsx: "Excel" };
export const kinds = ["MCQ", "TRUE_FALSE"] as const;
export type Kind = (typeof kinds)[number];
export const kindLabel = {
  MCQ: "Multiple choice",
  TRUE_FALSE: "True or false",
};
export type Bank = { id: string; name: string; count: number; version: number };
export type StoredQuestion = Question & {
  bank: string;
  id: string;
  type: Kind;
  topic: string;
  version: number;
};
export const normalize = (s: string) =>
  s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export function questionIssue(q: Question, type: Kind) {
  if (!q.prompt.trim()) return "Enter the question text.";
  if (
    q.choices.length < 2 ||
    q.choices.length > 10 ||
    q.choices.some((s) => !s.trim())
  )
    return "Enter 2–10 choices without gaps.";
  if (new Set(q.choices.map(normalize)).size !== q.choices.length)
    return "Choices must be distinct.";
  if (
    type === "TRUE_FALSE" &&
    q.choices.map(normalize).join("|") !== "true|false"
  )
    return "Use True and False in that order.";
  if (!q.choices[q.key]) return "Select the correct answer.";
  if ([q.prompt, ...q.choices].some((s) => s.length > 5000))
    return "Question and choice text must be at most 5,000 characters.";
  return "";
}
export const emptyQuestion = (): StoredQuestion => ({
  id: "",
  bank: "",
  type: "MCQ",
  prompt: "",
  key: -1,
  tie: false,
  choices: ["", ""],
  topic: "",
  version: 0,
});
export const changeType = (q: StoredQuestion, type: Kind) =>
  q.type === type
    ? q
    : {
        ...q,
        type,
        choices: type === "TRUE_FALSE" ? ["True", "False"] : ["", ""],
        key: -1,
      };
export const removeChoice = (q: StoredQuestion, i: number) => ({
  ...q,
  choices: q.choices.filter((_, j) => j !== i),
  key: q.key === i ? -1 : q.key > i ? q.key - 1 : q.key,
});
