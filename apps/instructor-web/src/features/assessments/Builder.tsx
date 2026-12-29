import {
  completeQuestion,
  questionMode,
} from "../../../../../packages/shared/identification";
import { Select } from "./../../components/Fields";
import { useAccessFields } from "../../components/AccessFields";
import { Banks } from "../../pages/banks/Banks";
import { Dialog, Segments } from "../../components/Controls";
import { EditorField } from "../../components/EditorField";
import { useState } from "react";
import type { EditorProps } from "../../components/EditorProps";
import { X, Plus, Trash2 } from "lucide-react";
import type { Question } from "../../../../../packages/shared";
import { terms } from "../../../../../packages/shared/teaching";
import { ImportQuestions } from "./ImportQuestions";
const blank = (): Question => ({
  prompt: "",
  choices: ["", ""],
  key: -1,
  tie: false,
});
export function Builder({
  draft,
  initial,
  locked,
  save,
  cancel,
  busy,
  dirty,
}: EditorProps) {
  const [questions, edit] = useState(
      initial?.questions?.length ? initial.questions : [blank()],
    ),
    [stage, change] = useState("Details"),
    [title, name] = useState(initial?.title || ""),
    [seconds, duration] = useState(String(initial?.seconds ?? 600)),
    [minutes, windowSize] = useState(initial?.minutes || "60"),
    [pass, threshold] = useState(String(initial?.pass ?? 50));
  const [term, setTerm] = useState(initial?.term || ""),
    [type, setType] = useState(
      initial?.type ||
        (!initial && new URLSearchParams(location.search).get("type") === "Exam"
          ? "Exam"
          : "Quiz"),
    );
  const access = useAccessFields(initial, dirty, busy);
  const [picking, pick] = useState(false);
  const values = {
    title,
    questions,
    seconds,
    minutes,
    pass,
    term: term || undefined,
    type,
    ...access.values,
    changeSchedule: true,
  };
  const clean = {
    ...values,
    questions: questions.filter(
      (q) =>
        q.prompt.trim() ||
        q.accepted?.some((v) => v.trim()) ||
        q.choices.some((c) => c.trim()),
    ),
  };
  const stages = ["Details", "Questions", "Settings", "Preview"];
  const [showKeys, checkKeys] = useState(false);
  const valid =
    !access.error &&
    title.trim() &&
    questions.every(completeQuestion) &&
    (access.dates.end ? [seconds] : [seconds, minutes]).every(
      (x) => Number.isInteger(+x) && +x > 0 && +x <= 100000,
    ) &&
    pass &&
    +pass >= 0 &&
    +pass <= 100;
  return (
    <>
      <div className="stepper">
        <Segments options={stages} current={stage} set={change} />
      </div>
      {!locked && stage === "Questions" && (
        <ImportQuestions
          draft={draft}
          dirty={dirty}
          save={() => save(clean, false, access.wrap)}
        />
      )}
      {stage === "Questions" && (
        <button type="button" onClick={() => pick(true)}>
          Choose from banks
        </button>
      )}
      {picking && (
        <Dialog title="Choose questions" close={() => pick(false)}>
          <Banks
            prior={questions}
            onPick={(qs) => {
              edit(qs);
              dirty.current = true;
              pick(false);
            }}
          />
        </Dialog>
      )}
      {stage !== "Settings" && access.error && (
        <p role="alert">
          Review the attachment or dates in Settings. {access.error}
        </p>
      )}
      <form
        onChange={() => (dirty.current = true)}
        onSubmit={(e) => {
          e.preventDefault();
          if (
            stage === "Questions" &&
            questions.some((q) => !completeQuestion(q))
          ) {
            checkKeys(true);
            const missing = questions.findIndex((q) => !completeQuestion(q));
            e.currentTarget
              .querySelector<HTMLInputElement>(
                'input[name="correct-' + missing + '"]',
              )
              ?.focus();
            return;
          }
          if (stage === "Settings" && access.error) return;
          if (stage !== "Preview") change(stages[stages.indexOf(stage) + 1]);
          else if (valid) save(values, true, access.wrap);
        }}
      >
        {stage === "Details" && (
          <>
            <EditorField
              field="title"
              label="Assessment title"
              value={title}
              change={name}
            />
            <label>
              Assessment type
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                <option>Quiz</option>
                <option>Exam</option>
              </Select>
            </label>
            <label>
              Term
              <Select value={term} onChange={(e) => setTerm(e.target.value)}>
                <option value="">Unspecified</option>
                {terms.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </label>
          </>
        )}
        {stage === "Questions" && (
          <>
            {questions.map((q, i) => {
              const patch = (p: Partial<Question>) => {
                dirty.current = true;
                edit(questions.map((x, j) => (j === i ? { ...x, ...p } : x)));
              };
              return (
                <fieldset key={i}>
                  <legend>Question {i + 1}</legend>
                  <EditorField
                    field="prompt"
                    label="Question"
                    value={q.prompt}
                    multiline
                    change={(prompt) => patch({ prompt })}
                  />
                  <Segments
                    options={["Multiple choice", "Identification"]}
                    current={q.kind ? "Identification" : "Multiple choice"}
                    set={(value) => {
                      if ((value === "Identification") !== !!q.kind)
                        patch(questionMode(value === "Identification"));
                    }}
                  />
                  {q.kind ? (
                    <label>
                      Accepted answers · one per line
                      <textarea
                        required
                        rows={3}
                        name={"correct-" + i}
                        value={q.accepted?.join("\n") || ""}
                        onChange={(e) =>
                          patch({ accepted: e.target.value.split("\n") })
                        }
                      />
                      <small>
                        Case and extra spaces are ignored. Enter up to 20
                        distinct answers, 500 characters each.
                      </small>
                      {showKeys && !completeQuestion(q) && (
                        <small role="alert">
                          Check the prompt and accepted answers. Remove blank or
                          duplicate lines.
                        </small>
                      )}
                    </label>
                  ) : (
                    <>
                      <small>Select the correct answer. *</small>
                      {showKeys && !q.choices[q.key] && (
                        <small role="alert">
                          Select a correct answer before continuing.
                        </small>
                      )}
                      {q.choices.map((v, j) => (
                        <div className="inline" key={j}>
                          <input
                            type="radio"
                            name={"correct-" + i}
                            aria-label={"Correct answer " + (j + 1)}
                            checked={q.key === j}
                            onChange={() => patch({ key: j })}
                          />
                          <EditorField
                            inline
                            field="choice"
                            label={"Choice " + (j + 1)}
                            value={v}
                            change={(value) =>
                              patch({
                                choices: q.choices.map((y, k) =>
                                  k === j ? value : y,
                                ),
                              })
                            }
                          />
                          {q.choices.length > 2 && (
                            <button
                              type="button"
                              aria-label="Delete choice"
                              onClick={() =>
                                patch({
                                  choices: q.choices.filter((_, k) => k !== j),
                                  key:
                                    q.key === j
                                      ? -1
                                      : q.key > j
                                        ? q.key - 1
                                        : q.key,
                                })
                              }
                            >
                              <X />
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        disabled={q.choices.length >= 10}
                        onClick={() => patch({ choices: [...q.choices, ""] })}
                      >
                        <Plus />
                        Choice
                      </button>
                    </>
                  )}
                  <label className="inline">
                    <input
                      type="checkbox"
                      checked={q.tie}
                      onChange={() => patch({ tie: !q.tie })}
                    />
                    Tie-breaker
                  </label>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        dirty.current = true;
                        edit(questions.filter((_, k) => k !== i));
                      }}
                    >
                      <Trash2 />
                      Delete question
                    </button>
                  )}
                </fieldset>
              );
            })}
            <button
              type="button"
              disabled={questions.length >= 100}
              onClick={() => {
                dirty.current = true;
                edit([...questions, blank()]);
              }}
            >
              <Plus />
              Add question
            </button>
          </>
        )}
        {stage === "Settings" && (
          <>
            <EditorField
              label="Attempt duration in seconds"
              field="seconds"
              value={seconds}
              change={duration}
            />
            {access.fields}
            {!access.dates.end && (
              <EditorField
                label="Access window in minutes"
                field="minutes"
                value={minutes}
                change={windowSize}
              />
            )}
            <small>
              Attempt duration limits each student. Closing time ends access for
              everyone. Leave opening blank for immediate access.
            </small>
            {access.upload}
            <EditorField
              label="Passing percentage"
              field="pass"
              value={pass}
              change={threshold}
            />
          </>
        )}
        {stage === "Preview" && (
          <>
            <h3>{title}</h3>
            <small>
              {seconds}s per attempt ·{" "}
              {access.dates.end
                ? "Closes " + access.dates.end.replace("T", " ")
                : "Open " + minutes + " min"}{" "}
              · Pass {pass}%
            </small>
            {questions.map((q, i) => (
              <section key={i}>
                {i + 1}. {q.prompt}
                {q.kind && <p>Identification · {q.accepted?.join(" / ")}</p>}
                {q.choices.map((x, j) => (
                  <p key={j}>
                    {x}
                    {q.key === j ? " (correct)" : ""}
                  </p>
                ))}
              </section>
            ))}
            {!valid && (
              <p role="alert">
                {!title.trim()
                  ? "Enter an assessment title in Details."
                  : questions.some((q) => !completeQuestion(q))
                    ? "Complete each question and select the correct answer in Questions."
                    : "Check both durations and the passing percentage in Settings."}
              </p>
            )}
          </>
        )}
        {stage !== "Settings" && access.progress > 0 && (
          <progress
            aria-label="Upload progress"
            value={access.progress}
            max={100}
          />
        )}
        <div className="editorActions">
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={cancel}
          >
            Cancel
          </button>
          {stage !== "Details" && (
            <button
              type="button"
              onClick={() => change(stages[stages.indexOf(stage) - 1])}
            >
              Previous
            </button>
          )}
          {locked ? (
            <small>Editing a published assessment</small>
          ) : (
            <button
              type="button"
              disabled={busy || !!access.error}
              onClick={() => save(clean, false, access.wrap)}
            >
              Save draft
            </button>
          )}
          <button
            className="primary"
            disabled={busy || (stage === "Preview" && !valid)}
          >
            {busy
              ? "Saving…"
              : stage === "Preview"
                ? locked
                  ? "Save changes"
                  : "Publish quiz"
                : "Continue"}
          </button>
        </div>
      </form>
    </>
  );
}
