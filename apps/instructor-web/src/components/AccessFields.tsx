import {DateField} from "./Fields";
import { useState } from "react";
import {
  academicZone,
  rangeError,
  scheduleFields,
  scheduleValues,
  type Material,
  type WindowDates,
} from "../../../../packages/shared/access";
import { withFile, type Change } from "../../../../packages/shared/uploads";
import { UploadField } from "./UploadField";
import { lessonAccept } from "../../../../packages/shared/documents";
export function useAccessFields(
  initial: (WindowDates & Material) | undefined,
  dirty: React.MutableRefObject<boolean>,
  busy: boolean,
  lesson = false,
) {
  const [dates, change] = useState(() => scheduleFields(initial));
  const [attachment, attach] = useState<Change>(),
    [progress, update] = useState(0);
  const [fileIssue, warnFile] = useState("");
  const error = fileIssue || rangeError(dates.start, dates.end);
  const fields = (
    <fieldset>
      <legend>Access period · {academicZone}</legend>
      <div className="twoFields">
        {(["start", "end"] as const).map((key) => (
          <label key={key}>
            {key === "start" ? "Opens" : "Closes"}
            <DateField
              type="datetime-local"
              value={dates[key]}
              onChange={(e) => {
                dirty.current = true;
                change({ ...dates, [key]: e.target.value });
              }}
            />
          </label>
        ))}
      </div>
      {!fileIssue && error && <small role="alert">{error}</small>}
    </fieldset>
  );
  const upload = (
    <UploadField
      onIssue={warnFile}
      disabled={busy}
      label={lesson ? "Lesson document" : "Reference material (optional)"}
      accept={lesson ? lessonAccept : undefined}
      limit={lesson ? 8 : undefined}
      existing={
        initial?.fileName || (initial?.file ? "Attached PDF" : undefined)
      }
      value={attachment}
      change={(v) => {
        dirty.current = true;
        attach(v);
      }}
      progress={progress}
    />
  );
  return {
    fields,
    upload,
    progress,
    error,
    hasFile: attachment === undefined ? !!initial?.file : !!attachment,
    dates,
    values: error ? {} : scheduleValues(dates),
    wrap: (payload: object) => withFile(payload, attachment, update),
  };
}
