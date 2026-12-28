import {Select,DateField} from "./Fields";
import {
  fieldIssue,
  academicPeriods,
  fieldLimit,
  optionalFields as optional,
} from "../../../../packages/shared/recordFields";
import {
  academicZone,
  rangeError,
  scheduleError,
} from "../../../../packages/shared/access";
import { withFile, type Change } from "../../../../packages/shared/uploads";
import { UploadField } from "./UploadField";
import { DismissDialog } from "./Controls";
import { useRef, useState, useContext } from "react";
import { terms } from "../../../../packages/shared/teaching";
type Values = Record<string, string>;
export type RecordForm = (
  label: string,
  fields: string[],
  send: (values: Values, wrap: (data: object) => object) => Promise<unknown>,
  initial?: Values,
  submitLabel?: string,
  description?: string,
) => React.ReactNode;
export type FormOptions = {
  fields: string[];
  initial?: Values;
  label: string;
  description?: string;
  send: (d: Values, wrap: (data: object) => object) => Promise<unknown>;
  onSaved?: (result: unknown) => void;
};
const captions: Values = {
  record: "Privilege applied",
  due: "Submission deadline",
  start: "Opens",
  end: "Closes",
  draft: "Publication",
  year: "Academic year",
  instructions: "Instructions",
  criteria: "Grading criteria",
  term: "Academic term",
};
const validate = (key: string, value: string) =>
  fieldIssue(key, value, captions[key]);
export function ActionForm({
  label,
  fields,
  send,
  run,
  busy,
  initial = {},
  description,
  onSaved,
}: FormOptions & {
  run: (fn: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
}) {
  const [fileIssue, warnFile] = useState("");
  const [attachment, attach] = useState<Change>(),
    [progress, update] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Values>({});
  const cancel = useContext(DismissDialog);
  const pending = useRef(false);
  return (
    <form
      ref={form}
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending.current || busy || fileIssue) return;
        const f = e.currentTarget,
          data = Object.fromEntries(new FormData(f)) as Values;
        const issues = Object.fromEntries(
          fields.map((k) => [k, validate(k, data[k] || "")]),
        );
        if (!issues.start && fields.includes("end"))
          issues.end =
            rangeError(data.start, data.end) ||
            (!data.end && label === "Save schedule"
              ? "Choose a closing time."
              : "");
        if (fields.includes("due") && !issues.start && !issues.end)
          issues.due = scheduleError(data.start, data.end, data.due);
        setErrors(issues);
        const invalid = fields.find((k) => issues[k]);
        if (invalid) {
          (f.elements.namedItem(invalid) as HTMLElement)?.focus();
          return;
        }
        pending.current = true;
        try {
          await run(async () => {
            const result = await send(data, (body) =>
              withFile(body, attachment, update),
            );
            delete f.dataset.dirty;
            onSaved?.(result);
          });
        } finally {
          pending.current = false;
        }
      }}
    >
      {description && <p className="formContext">{description}</p>}
      {fields.includes("start") && (
        <small>
          Dates use {academicZone}.{" "}
          {fields.includes("due")
            ? "The deadline marks late work. Closing access stops submissions."
            : "Closing access ends active attempts."}
        </small>
      )}
      {fields.map((k) => {
        if (k === "file")
          return (
            <UploadField
              accept={fields.includes("cost")?".jpg,.jpeg,.png":undefined}
              label={fields.includes("cost")?"Reward photo (optional)":undefined}
              onIssue={warnFile}
              key={k}
              existing={initial.file}
              value={attachment}
              change={(v) => {
                attach(v);
                if (form.current) form.current.dataset.dirty = "true";
              }}
              progress={progress}
              disabled={busy}
            />
          );
        if (k === "draft")
          return (
            <label key={k}>
              Publication
              <Select name="draft" defaultValue={initial.draft || "no"}>
                <option value="no">Publish on schedule</option>
                <option value="yes">Draft</option>
              </Select>
            </label>
          );

        const caption = captions[k] || k[0].toUpperCase() + k.slice(1);
        const required =
          !optional.includes(k) || (k === "end" && label === "Save schedule");
        const check = (v: string) =>
          setErrors((old) => ({ ...old, [k]: validate(k, v) }));
        const props = {
          name: k,
          required,
          defaultValue: initial[k] || "",
          "aria-label": caption,
          "aria-invalid": !!errors[k],
          "aria-describedby": errors[k] ? "error-" + k : undefined,
          onBlur: (
            e: React.FocusEvent<
              HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
            >,
          ) => check(e.target.value),
          onChange: (
            e: React.ChangeEvent<
              HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
            >,
          ) => {
            if (errors[k]) check(e.target.value);
          },
        };
        return (
          <label key={k}>
            <span>
              {caption}
              {required ? <span aria-hidden="true"> *</span> : " (optional)"}
            </span>
            {["instructions", "criteria", "feedback"].includes(k) ? (
              <textarea {...props} maxLength={5000} />
            ) : k === "year" || k === "semester" ? (
              <Select {...props}>
                <option value="">None</option>
                {academicPeriods(k, initial[k]).map((period) => (
                  <option key={period}>{period}</option>
                ))}
              </Select>
            ) : k === "term" ? (
              <Select {...props}>
                <option value="">No term</option>
                {terms.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            ) : (
              <DateField
                {...props}
                type={
                  ["due", "start", "end"].includes(k)
                    ? "datetime-local"
                    : ["cost", "grade"].includes(k)
                      ? "number"
                      : "text"
                }
                maxLength={fieldLimit(k)}
                min={k === "cost" ? 1 : k === "grade" ? 0 : undefined}
                step={k === "grade" ? "any" : undefined}
                max={k === "grade" ? 100 : k === "cost" ? 100000 : undefined}
              />
            )}
            {errors[k] && (
              <small role="alert" id={"error-" + k}>
                {errors[k]}
              </small>
            )}
          </label>
        );
      })}
      <div className="formActions">
        {cancel && (
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={cancel}
          >
            Cancel
          </button>
        )}
        <button
          className="primary"
          disabled={busy || !!fileIssue}
          aria-busy={busy}
        >
          <span className="buttonText">{label}</span>
          {busy && (
            <span className="busyText" role="status">
              Saving…
            </span>
          )}
        </button>
      </div>
    </form>
  );
}
