import type { LucideIcon } from "lucide-react-native";
import { Sheet, usePrompt } from "../Sheet";
import {
  fieldIssue,
  optionalFields as optional,
} from "../../../../packages/shared/recordFields";
import React, { useState, useContext } from "react";
import { View } from "react-native";
import { Text } from "../../Type";
import { palette as c, s } from "../../ui";
import { Button, Input, Options } from "../controls";
import { terms } from "../../../../packages/shared/teaching";
import { MaterialPicker } from "../MaterialPicker";
import { ScheduleField, AcademicPeriod } from "./ScheduleField";
import {
  academicZone,
  rangeError,
  scheduleError,
} from "../../../../packages/shared/access";
import { withFile, type Change } from "../../../../packages/shared/uploads";

export const RequestState = React.createContext({
  busy: false,
  error: "",
  saved: () => {},
});
const labels = {
  start: "Opens",
  end: "Closes",
  draft: "Publication",
  file: "Attachment",
  name: "Class and section",
  section: "Section",
  displayName: "Display name",
  navigation: "Website navigation",
  year: "Academic year",
  semester: "Semester",
  title: "Title",
  cost: "Merit cost",
  grade: "Grade out of 100",
  feedback: "Feedback",
  voucher: "Student voucher code",
  record: "Privilege applied",
  due: "Submission deadline",
  instructions: "Instructions",
  criteria: "Grading criteria",
  term: "Academic term",
};
type Key = keyof typeof labels;
type Values = Record<string, string>;
const validate = (key: Key, value: string) =>
  fieldIssue(key, value, labels[key]);
export function RecordSheet({
  trigger,
  primary = false,
  title,
  fields,
  requireEnd = false,
  initial = {},
  submit,
  save,
}: {
  trigger?: { label: string; icon: LucideIcon };
  primary?: boolean;
  title: string;
  fields: Key[];
  requireEnd?: boolean;
  initial?: Values;
  submit: string;
  save: (
    data: Values,
    done: () => void,
    wrap: (data: object) => object,
  ) => void;
}) {
  const [notify, prompt] = usePrompt();
  const [visible, show] = useState(false),
    [values, set] = useState<Values>({}),
    [checked, check] = useState(false);
  const [fileIssue, warnFile] = useState(""),
    [attachment, attach] = useState<Change>(),
    [progress, updateProgress] = useState(0);
  const range =
    rangeError(values.start, values.end) ||
    (requireEnd && !values.end ? "Enter a closing date and time." : "");
  const deadlineIssue = !range
    ? scheduleError(values.start, values.end, values.due)
    : "";
  const { busy, error, saved } = useContext(RequestState);
  const cancel = () => {
    if (busy) return;
    if (
      attachment !== undefined ||
      fields.some((k) => (values[k] || "") !== (initial[k] || ""))
    )
      notify("Discard unsaved changes?", undefined, [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: () => show(false) },
      ]);
    else show(false);
  };
  return (
    <>
      <Button
        label={trigger?.label || title}
        icon={trigger?.icon}
        primary={primary}
        disabled={busy}
        onPress={() => {
          set({ ...initial });
          attach(undefined);
          warnFile("");
          check(false);
          show(true);
        }}
      />
      <Sheet
        visible={visible}
        prompt={prompt}
        title={title}
        busy={busy}
        close={cancel}
      >
        {fields.includes("start") && (
          <Text style={s.note}>
            Times use {academicZone}. Leave opening blank for immediate access.
            {fields.includes("due") &&
              " The deadline marks late work. Closing access stops submissions."}
          </Text>
        )}
        {fields.map((k) => {
          const value = values[k] || "",
            update = (v: string) => set((old) => ({ ...old, [k]: v }));
          if (k === "year" || k === "semester")
            return (
              <AcademicPeriod
                key={k}
                field={k}
                label={labels[k]}
                value={value}
                set={update}
              />
            );
          if (k === "start" || k === "end" || k === "due")
            return (
              <ScheduleField
                key={k}
                label={labels[k]}
                value={value}
                set={update}
                required={k === "end" && requireEnd}
                issue={
                  k === "end" && (checked || value)
                    ? range
                    : k === "due"
                      ? deadlineIssue
                      : ""
                }
              />
            );
          return (
            <View key={k} style={{ gap: 4 }}>
              {k === "file" ? (
                <MaterialPicker
                  accept={fields.includes("cost")?".jpg,.jpeg,.png":undefined}
                  error={fileIssue}
                  warn={warnFile}
                  existing={initial.file}
                  value={attachment}
                  change={attach}
                  progress={progress}
                  disabled={busy}
                />
              ) : k === "draft" ? (
                <>
                  <Text style={s.note}>Publication</Text>
                  <Options
                    items={["Draft", "Published"]}
                    value={value}
                    set={update}
                  />
                </>
              ) : k === "navigation" ? (
                <>
                  <Text style={s.note}>Website navigation</Text>
                  <Options
                    items={["Standard", "Compact"]}
                    value={value}
                    set={update}
                  />
                </>
              ) : k === "term" ? (
                <>
                  <Text style={s.note}>Academic term</Text>
                  <Options
                    items={["None", ...terms]}
                    value={value || "None"}
                    set={(v) => update(v === "None" ? "" : v)}
                  />
                </>
              ) : (
                <Input
                  label={
                    labels[k] + (optional.includes(k) ? " (optional)" : " *")
                  }
                  value={value}
                  submitted={checked}
                  issue={validate(k, value)}
                  numeric={k === "grade" || k === "cost"}
                  set={update}
                  multi={["instructions", "criteria", "feedback"].includes(k)}
                />
              )}
            </View>
          );
        })}
        {checked && !!error && (
          <Text accessibilityRole="alert" style={{ color: c.danger }}>
            {error}
          </Text>
        )}
        <Button
          primary
          label={busy ? "Saving…" : submit}
          loading={busy}
          disabled={!!fileIssue}
          onPress={() => {
            check(true);
            if (
              range ||
              deadlineIssue ||
              fields.some((k) => validate(k, values[k] || ""))
            )
              return;
            save(
              values,
              () => {
                show(false);
                saved();
              },
              (data) => withFile(data, attachment, updateProgress),
            );
          }}
        />
        <Button label="Cancel" disabled={busy} onPress={cancel} />
      </Sheet>
    </>
  );
}
