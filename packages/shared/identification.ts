import type { Question, Attempt } from "./index.ts";
export const normalizeAnswer = (value: string) =>
  value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
export function completeQuestion(q: Question) {
  if (!q.prompt.trim()) return false;
  if (q.kind !== "identification")
    return (
      q.choices.length >= 2 &&
      !!q.choices[q.key]?.trim() &&
      q.choices.every((c) => c.trim())
    );
  const values = q.accepted?.map(normalizeAnswer) || [];
  return (
    values.length > 0 &&
    values.length <= 20 &&
    values.every((v) => v && v.length <= 500) &&
    new Set(values).size === values.length
  );
}
export function questionMode(identification: boolean): Partial<Question> {
  return identification
    ? { kind: "identification", accepted: [""], key: -1, choices: [] }
    : { kind: undefined, accepted: undefined, key: -1, choices: ["", ""] };
}
export function answerReview(q: Question, a: Attempt, i: number) {
  const raw = a.answers[i];
  const response = typeof raw === "string" ? raw : q.choices[raw] || "";
  const matched =
    q.kind === "identification"
      ? !!response &&
        !!q.accepted?.some(
          (value) => normalizeAnswer(value) === normalizeAnswer(response),
        )
      : raw === q.key;
  return {
    prompt: q.prompt,
    response,
    expected: q.accepted?.join(" / ") || q.choices[q.key],
    correct: a.overrides?.[i] ?? matched,
  };
}
