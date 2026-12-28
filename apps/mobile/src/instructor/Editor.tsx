import {formats,type Format,videoLink} from "../../../../packages/shared/lessonContent";
import {useDockInset} from "../GlassDock";
import { useNavigationGuard } from "../../navigation";
import { useDialog } from "../Sheet";
import { PageHeader, StickyHeader } from "../Headers";
import { Text } from "../../Type";
import { useState, useEffect } from "react";
import {
  View,
  BackHandler,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { terms, type Draft } from "../../../../packages/shared/teaching";
import type { Question } from "../../../../packages/shared";
import { fieldIssue } from "../../../../packages/shared/recordFields";
import { api } from "../session";
import { s, pageFrame, palette as c } from "../../ui";
import { Button, Card, Input, Options, type Run } from "../controls";
import { Banks } from "./Banks";
import { MaterialPicker } from "../MaterialPicker";
import { withFile, type Change } from "../../../../packages/shared/uploads";
import {
  localTime,
  academicZone,
  scheduleValues,
  rangeError,
  dateError,
} from "../../../../packages/shared/access";
import { ScheduleField } from "./ScheduleField";
import { Import } from "./Import";
import { lessonAccept } from "../../../../packages/shared/documents";
// Preserve the snapshot the instructor opened. The server compares it before writing.
export type EditorItem = Draft & { original?: string; end?: number };
export function Editor({
  initial,
  message,
  roomName,
  busy,
  run,
  close,
  reload,
}: {
  initial: EditorItem;
  message: string;
  roomName: string;
  busy: boolean;
  run: Run;
  close: () => void;
  reload: () => Promise<Draft[]>;
}) {
  const dock=useDockInset();
  const notify = useDialog();
  const { width, height, fontScale } = useWindowDimensions();
  const [d, set] = useState(initial),
    [changed, mark] = useState(false),
    [step, go] = useState("Details"),
    [index, select] = useState(0),
    [start, time] = useState(localTime(d.start)),
    [end, until] = useState(localTime(d.end)),
    [fileIssue, warnFile] = useState(""),
    [attachment, attach] = useState<Change>(),
    [progress, updateProgress] = useState(0);
  const quiz = d.kind === "quiz",
    qs = d.questions || [],
    q = qs[index];
  const format=d.format||(d.original&&!d.fileName?"Text":"File");
  const patch = (v: Partial<Draft>) => {
    set({ ...d, ...v });
    mark(true);
  };
  const update = (p: Partial<Question>) =>
    patch({ questions: qs.map((x, i) => (i === index ? { ...x, ...p } : x)) });
  const published = !!initial.original;
  const startIssue = rangeError(start, end);
  const schedule = (
    <>
      <Text style={s.note}>
        Times use {academicZone}. Leave opening blank for immediate access.
      </Text>
      <ScheduleField
        label="Opens"
        value={start}
        issue={dateError(start)}
        set={(x) => {
          time(x);
          mark(true);
        }}
      />
      <ScheduleField
        label="Closes"
        value={end}
        issue={startIssue}
        set={(x) => {
          until(x);
          mark(true);
        }}
      />
    </>
  );
  function publicationIssue() {
    if (fileIssue) return "Check the attachment in Details.";
    if (startIssue) return startIssue;
    if (!d.title.trim()) return "Enter a title in Details.";
    if (!quiz) {
      if (!d.body?.trim()) return "Add a lesson description in Details.";
      if(format==="Video"&&!(d.videoUrl?videoLink(d.videoUrl):attachment===undefined?d.fileName:attachment))return "Choose a valid MP4 or YouTube link.";
      if (format==="File"&&!(attachment === undefined ? d.fileName : attachment))
        return "Attach a PDF or DOCX lesson document in Details.";
      return "";
    }
    if (!qs.length) return "Add at least one question.";
    const invalid = qs.findIndex(
      (x) =>
        !x.prompt.trim() ||
        x.choices.length < 2 ||
        x.choices.some((c) => !c.trim()) ||
        !x.choices[x.key],
    );
    if (invalid >= 0)
      return (
        "Complete question " + (invalid + 1) + " and select its correct answer."
      );

    if (
      (end ? [d.seconds] : [d.seconds, d.minutes]).some(
        (v) => !v || !Number.isInteger(+v) || +v < 1 || +v > 100000,
      )
    )
      return "Enter whole durations between 1 and 100,000 in Settings.";
    if (!d.pass?.trim() || !(+d.pass >= 0 && +d.pass <= 100))
      return "Set the passing percentage between 0 and 100.";
    return "";
  }
  const issue = publicationIssue();
  useNavigationGuard((proceed) =>
    confirmClose(() => {
      close();
      proceed();
    }),
  );
  function cancel() {
    confirmClose(close);
  }
  function confirmClose(done: () => void) {
    if (busy) return;
    if (!changed) return done();
    notify("Discard unsaved edits?", undefined, [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: done },
    ]);
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      cancel();
      return true;
    });
    return () => listener.remove();
  });
  const save = (publish: boolean) =>
    run(
      async () => {
        if (startIssue) throw Error(startIssue);
        const dates = scheduleValues({ start, end });
        const result = await api.call(
          "editor",
          withFile(
            { ...d,...(!quiz&&{format}), ...dates, changeSchedule: true, publish },
            attachment,
            updateProgress,
          ),
        );
        if (!publish) {
          set({
            ...d,
            version: result.version,
            ...dates,
            fileName: attachment === undefined ? d.fileName : attachment?.name,
          });
          attach(undefined);
          mark(false);
        }
      },
      publish
        ? () => {
            close();
            notify(
              published
                ? "Changes saved"
                : quiz
                  ? "Assessment published"
                  : "Lesson published",
            );
          }
        : undefined,
    );
  const steps = quiz
    ? ["Details", "Questions", "Settings", "Preview"]
    : ["Details", "Preview"];
  const preview = step === "Preview";
  const narrow = width / fontScale < 345;
  const actions = (
    <View
      style={[
        pageFrame,
        {
          paddingVertical: 12,
          gap: 10,
          flexDirection: narrow ? "column" : "row",
        },
      ]}
    >
      {!published && (
        <View style={!narrow && s.fill}>
          <Button
            label={d.version && !changed ? "Draft saved" : "Save draft"}
            disabled={!!fileIssue || busy || (!!d.version && !changed)}
            onPress={() => save(false)}
          />
        </View>
      )}
      <View style={!narrow && { flex: 1.35 }}>
        <Button
          primary
          pill
          label={
            busy
              ? "Saving…"
              : !preview
                ? "Next"
                : published
                  ? "Save changes"
                  : quiz
                    ? "Publish assessment"
                    : "Publish lesson"
          }
          disabled={busy || (preview && !!issue)}
          onPress={() =>
            preview ? save(true) : go(steps[steps.indexOf(step) + 1])
          }
        />
      </View>
    </View>
  );
  const pinActions = height / fontScale >= 560;
  return (
    <>
      <StickyHeader>
        <PageHeader
          title={quiz ? "Assessment editor" : "Lesson editor"}
          back={cancel}
        />
        <Options items={steps} value={step} set={go} />
      </StickyHeader>
      <ScrollView
        key={step}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.page, { paddingTop: 16 }]}
      >
        {step === "Details" && (
          <Card title={quiz ? "Assessment details" : "Lesson details"}>
            <Input
              label="Title *"
              issue={fieldIssue("title", d.title)}
              value={d.title}
              set={(title) => patch({ title })}
            />
            {quiz ? (
              <Options
                items={["Quiz", "Exam"]}
                value={d.type}
                set={(type) => patch({ type })}
              />
            ) : (
              <>
                <Text style={s.note}>Classroom · {roomName}</Text>
                <Input
                  label="Lesson description *"
                  issue={fieldIssue("body", d.body || "", "lesson description")}
                  multi
                  value={d.body}
                  set={(body) => patch({ body })}
                />
                <Button
                  label={
                    d.hidden
                      ? "Visibility · Hidden from students"
                      : "Visibility · Visible to enrolled students"
                  }
                  onPress={() => patch({ hidden: !d.hidden })}
                />
              </>
            )}
            <Text style={s.note}>Academic term</Text>
            <Options
              items={terms}
              value={d.term}
              set={(term) => patch({ term })}
            />
            {!quiz && schedule}
            {!quiz&&<><Text style={s.label}>Content type</Text>
 <Options items={[...formats]} value={format} set={v=>{if(v===format)return;patch({format:v as Format,videoUrl:""});attach(null);warnFile("")}}/>
 {format==="Video"&&<Input kind="url" label="HTTPS MP4 or YouTube link" value={d.videoUrl||""} set={url=>{patch({videoUrl:url});attach(null);warnFile("")}}/>}</>}
            {(quiz||format==="File"||format==="Video"&&!d.videoUrl)&&<MaterialPicker
              error={fileIssue}
              warn={warnFile}
              existing={d.fileName}
              accept={quiz ? undefined : format==="Video"?".mp4":lessonAccept}
              value={attachment}
              change={(x) => {
                attach(x);
                mark(true);
              }}
              progress={progress}
              disabled={busy}
            />}
          </Card>
        )}
        {step === "Questions" && (
          <>
            <Banks
              prior={qs}
              onPick={(questions) => {
                select(Math.min(qs.length, questions.length - 1));
                patch({ questions });
              }}
            />
            {!published && (
              <Import
                draft={d}
                changed={changed}
                run={run}
                refresh={async () => {
                  const current = (await reload()).find((x) => x.id === d.id);
                  if (current) {
                    set(current);
                    select(0);
                  }
                }}
              />
            )}
            {q && (
              <Card title={"Question " + (index + 1) + " of " + qs.length}>
                <View style={s.row}>
                  <Button
                    label="Previous"
                    disabled={index === 0}
                    onPress={() => select(index - 1)}
                  />
                  <Button
                    label="Next"
                    disabled={index >= qs.length - 1}
                    onPress={() => select(index + 1)}
                  />
                </View>
                <Input
                  label="Question *"
                  issue={fieldIssue("prompt", q.prompt, "question")}
                  value={q.prompt}
                  set={(prompt) => update({ prompt })}
                />
                {q.choices.map((v, i) => (
                  <Input
                    key={i}
                    label={"Choice " + (i + 1) + " *"}
                    issue={fieldIssue("choice", v)}
                    value={v}
                    set={(x) =>
                      update({
                        choices: q.choices.map((a, j) => (i === j ? x : a)),
                      })
                    }
                  />
                ))}
                {q.choices.length < 10 && (
                  <Button
                    label="Add choice"
                    onPress={() => update({ choices: [...q.choices, ""] })}
                  />
                )}
                {q.choices.length > 2 && (
                  <Button
                    label="Remove last choice"
                    onPress={() =>
                      update({
                        choices: q.choices.slice(0, -1),
                        key: q.key === q.choices.length - 1 ? -1 : q.key,
                      })
                    }
                  />
                )}
                <Text>Correct choice</Text>
                <Options
                  items={q.choices.map((_, i) => String(i + 1))}
                  value={String(q.key + 1)}
                  set={(x) => update({ key: +x - 1 })}
                />
                <Button
                  label={q.tie ? "Tie breaker on" : "Tie breaker off"}
                  onPress={() => update({ tie: !q.tie })}
                />
                <Button
                  label="Remove question"
                  onPress={() => {
                    patch({ questions: qs.filter((_, i) => i !== index) });
                    select(0);
                  }}
                />
              </Card>
            )}
            <Button
              label="Add Question"
              disabled={qs.length >= 100}
              onPress={() => {
                select(qs.length);
                patch({
                  questions: [
                    ...qs,
                    { prompt: "", choices: ["", ""], key: -1, tie: false },
                  ],
                });
              }}
            />
          </>
        )}
        {step === "Settings" && (
          <Card title="Availability">
            {schedule}
            {!end && (
              <Input
                label="Access period in minutes if no closing date *"
                numeric
                issue={fieldIssue("minutes", d.minutes || "")}
                value={d.minutes}
                set={(minutes) => patch({ minutes })}
              />
            )}
            <Input
              label="Attempt duration in seconds *"
              numeric
              issue={fieldIssue("seconds", d.seconds || "")}
              value={d.seconds}
              set={(seconds) => patch({ seconds })}
            />
            <Input
              label="Passing percentage *"
              numeric
              issue={fieldIssue("pass", d.pass || "", "passing percentage")}
              value={d.pass}
              set={(pass) => patch({ pass })}
            />
          </Card>
        )}
        {step === "Preview" && (
          <Card title={d.title || "Untitled"}>
            <Text>
              {d.term} {quiz ? d.type : d.body}
            </Text>
            <Text style={s.note}>
              {start || "Immediate access"} –{" "}
              {end || (quiz ? d.minutes + " minutes" : "No closing date")} ·{" "}
              {academicZone}
            </Text>
            <Text style={s.note}>
              {attachment === undefined ? d.fileName : attachment?.name}
            </Text>
            {qs.map((x, i) => (
              <Text key={i} style={s.body}>
                {i + 1}. {x.prompt}
                {"\n"}
                {x.choices.join(" · ")}
                {"\n"}Answer · {x.choices[x.key] || "Select a correct answer"}
              </Text>
            ))}
            {!!issue && (
              <Text accessibilityRole="alert" style={{ color: c.danger }}>
                {issue}
              </Text>
            )}
          </Card>
        )}
        {progress > 0 && <Text>Uploading · {progress}%</Text>}
        {!pinActions && actions}
      </ScrollView>
      <View style={{paddingBottom:dock}}>
      {pinActions && (
        <View
          style={{
            backgroundColor: c.paper,
            borderTopWidth: 1,
            borderColor: c.line,
          }}
        >
          {actions}
        </View>
      )}
      {!!message && (
        <Text
          accessibilityRole="alert"
          style={{ color: c.danger, padding: 12 }}
        >
          {message}
        </Text>
      )}
    </View></>
  );
}
