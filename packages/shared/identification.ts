import type { Question, Attempt } from "./index.ts";
export const normalizeAnswer = (value: string, sensitive = false) => {
  const clean = value.normalize("NFC").trim().replace(/\s+/gu, " ");
  return sensitive ? clean : clean.toLowerCase();
};
export const totalPoints = (questions: Question[]) =>
  Number(questions.reduce((s, q) => s + (q.points ?? 1), 0).toFixed(6));
export function completeQuestion(q: Question) {
  if (
    !q.prompt.trim() ||
    !(
      Number.isFinite(q.points ?? 1) &&
      (q.points ?? 1) >= 0.000001 &&
      (q.points ?? 1) <= 10000
    )
  )
    return false;
  if (q.kind !== "identification")
    return (
      q.choices.length >= 2 &&
      !!q.choices[q.key]?.trim() &&
      q.choices.every((c) => c.trim())
    );
  const values =
    q.accepted?.map((v) => normalizeAnswer(v, q.caseSensitive)) || [];
  return (
    values.length > 0 &&
    (!q.fractions ||
      (q.fractions.length === values.length &&
        q.fractions.includes(100) &&
        q.fractions.every((v) => v > 0 && v <= 100))) &&
    values.length <= 20 &&
    values.every((v) => v && v.length <= 500) &&
    new Set(values).size === values.length
  );
}
export function questionMode(identification: boolean): Partial<Question> {
  return identification
    ? { kind: "identification", accepted: [""], key: -1, choices: [] }
    : {
        kind: undefined,
        accepted: undefined,
        caseSensitive: undefined,
        fractions: undefined,
        answerFeedback: undefined,
        key: -1,
        choices: ["", ""],
      };
}
export function answerReview(q: Question, a: Attempt, i: number) {
  const raw = a.answers[i];
  const response = typeof raw === "string" ? raw : q.choices[raw] || "";
  const index =
    q.kind === "identification"
      ? (q.accepted?.findIndex(
          (v) =>
            !!response &&
            normalizeAnswer(v, q.caseSensitive) ===
              normalizeAnswer(response, q.caseSensitive),
        ) ?? -1)
      : typeof raw === "number"
        ? raw
        : -1;
  const fraction =
    q.kind === "identification"
      ? index < 0
        ? 0
        : (q.fractions?.[index] ?? 100)
      : raw === q.key
        ? 100
        : 0;
  const override = a.overrides?.[i];
  const points = q.points ?? 1;
  return {
    prompt: q.prompt,
    response,
    expected: q.accepted?.join(" / ") || q.choices[q.key],
    correct: override ?? fraction === 100,
    points,
    earned: Number(
      (
        points * (override === undefined ? fraction / 100 : Number(override))
      ).toFixed(6),
    ),
    feedback: [q.feedback, q.answerFeedback?.[index]]
      .filter(Boolean)
      .join("\n"),
  };
}

export type ShortFields = {
  q: Question;
  patch: (v: Partial<Question>) => void;
};
export function answerFields({ q, patch }: ShortFields) {
  const values = q.accepted ?? [];
  return {
    answers: values.join("\n"),
    change: (s: string) => {
      const accepted = s.split("\n");
      const indices = accepted.map((a, i) =>
        values.includes(a)
          ? values.indexOf(a)
          : values.length === accepted.length
            ? i
            : -1,
      );
      patch({
        accepted,
        fractions: indices.map((i) => q.fractions?.[i] ?? 100),
        answerFeedback: indices.map((i) => q.answerFeedback?.[i] ?? ""),
      });
    },
    rows: values.map((answer, i) => ({
      answer,
      percent: String(q.fractions?.[i] ?? 100),
      message: q.answerFeedback?.[i] ?? "",
      setPercent: (s: string) =>
        patch({
          fractions: values.map((_, j) =>
            i === j ? Number(s) || 0 : (q.fractions?.[j] ?? 100),
          ),
        }),
      setMessage: (s: string) =>
        patch({
          answerFeedback: values.map((_, j) =>
            i === j ? s : (q.answerFeedback?.[j] ?? ""),
          ),
        }),
    })),
  };
}
