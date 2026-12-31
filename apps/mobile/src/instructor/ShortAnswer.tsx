import {
  answerFields,
  completeQuestion,
  type ShortFields,
} from "../../../../packages/shared/identification";
import { Input, Options } from "../controls";
import { Fragment, useState } from "react";

// Keep a trailing decimal separator while the instructor is typing.
function Decimal({
  label,
  value,
  set,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
}) {
  const [raw, write] = useState("");
  return (
    <Input
      label={label}
      numeric
      value={Number(raw) === value ? raw : String(value)}
      set={(input) => {
        const v = input.replace(",", ".");
        if (!/^\d{0,5}(\.\d{0,6})?$/.test(v)) return;
        const next = v === "." ? "0." : v;
        write(next);
        set(Number(next));
      }}
    />
  );
}
export function ShortAnswer({ q, patch }: ShortFields) {
  const fields = answerFields({ q, patch });
  return (
    <>
      <Input
        label="Accepted answers · one per line"
        exactText
        multi
        value={fields.answers}
        set={fields.change}
        issue={
          completeQuestion(q)
            ? ""
            : "Enter a prompt, positive points and 1–20 distinct answers with at least one worth 100%."
        }
      />
      <Options
        items={["Ignore case", "Match case"]}
        value={q.caseSensitive ? "Match case" : "Ignore case"}
        set={(v) => patch({ caseSensitive: v === "Match case" })}
      />
      <Decimal
        label="Points"
        value={q.points ?? 1}
        set={(points) => patch({ points })}
      />
      <Input
        label="General feedback"
        maxLength={2000}
        multi
        value={q.feedback ?? ""}
        set={(feedback) => patch({ feedback })}
      />
      {fields.rows.map((r, i) => (
        <Fragment key={i}>
          <Decimal
            label={"Answer " + (i + 1) + " (%)"}
            value={Number(r.percent)}
            set={(n) => r.setPercent(String(n))}
          />
          <Input
            maxLength={2000}
            label={"Feedback for answer " + (i + 1)}
            value={r.message}
            set={r.setMessage}
          />
        </Fragment>
      ))}
    </>
  );
}
