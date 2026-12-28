import {DateField} from "./Fields";
import { useId, useState } from "react";
import {
  fieldIssue,
  fieldLimit,
} from "../../../../packages/shared/recordFields";

// Keep incomplete drafts editable. Report problems on blur or when advancing.
export function EditorField({
  label,
  field,
  value,
  change,
  multiline = false,
  disabled = false,
  inline = false,
}: {
  label: string;
  field: string;
  value: string;
  change: (value: string) => void;
  multiline?: boolean;
  disabled?: boolean;
  inline?: boolean;
}) {
  const [touched, touch] = useState(false);
  const id = useId();
  const issue = fieldIssue(field, value, label);
  const error = touched && !disabled ? issue : "";
  const props = {
    value,
    disabled,
    required: field !== "due",
    maxLength: fieldLimit(field),
    "aria-label": label,
    "aria-invalid": !!error,
    "aria-describedby": error ? id : undefined,
    onBlur: () => touch(true),
    ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => {
      el?.setCustomValidity(issue);
    },
    onInvalid: (
      e: React.InvalidEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      e.preventDefault();
      touch(true);
      if (e.currentTarget.form?.querySelector(":invalid") === e.currentTarget)
        e.currentTarget.focus();
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      change(e.target.value),
  };
  const numeric = ["pass", "minutes", "seconds"].includes(field);
  return (
    <label className={inline ? "inlineField" : undefined}>
      {!inline && (
        <span>
          {label}
          {props.required && <span aria-hidden="true"> *</span>}
        </span>
      )}
      {multiline ? (
        <textarea rows={field === "body" ? 9 : 3} {...props} />
      ) : (
        <DateField
          {...props}
          type={
            numeric ? "number" : field === "due" ? "datetime-local" : "text"
          }
          min={numeric ? (field === "pass" ? 0 : 1) : undefined}
          max={numeric ? (field === "pass" ? 100 : 100000) : undefined}
          step={field === "pass" ? "any" : undefined}
          placeholder={inline ? label : undefined}
        />
      )}
      {error && (
        <small role="alert" id={id}>
          {error}
        </small>
      )}
    </label>
  );
}
