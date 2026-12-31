import { useState, useEffect, type RefObject } from "react";
import type { Quiz, Room } from "../../../../packages/shared";
import {
  displayTime,
  statusOf,
  windowLabel,
} from "../../../../packages/shared/access";
import { withFile, type Change } from "../../../../packages/shared/uploads";
import { api } from "../services/api";
import {confirmTask} from "../../../../packages/shared/processing";
import { confirmDiscard } from "../components/Controls";
import { UploadField } from "../components/UploadField";
import {Media,Clay} from "../components/Discovery";
import { LessonViewer } from "../features/lessons/LessonViewer";
import type { Actions } from "./learning";

type Props = Actions & { room: Room; now: number };
function Attachment({
  room,
  id,
  student,
  filename,
}: {
  room: string;
  id: string;
  student?: string;
  filename?: string;
}) {
  const [error, report] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          report("");
          try {
            location.assign(
              (await api.call("files/" + room + "/" + id, { student })).url,
            );
          } catch (e) {
            report((e as Error).message);
          }
        }}
      >
        {filename || "Download attachment"}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function Lesson({
  room,
  lesson,
  now,
  busy,
  run,
}: Props & { lesson: Room["lessons"][number] }) {
  const available = statusOf(lesson, now) === "Available";
  return (
    <>
      <div className="lessonLayout"><div>{available ? <LessonViewer room={room} id={lesson.id} />:<Media name={lesson.title} kind="Lessons"/>}</div>
      <aside className="summaryPanel"><Clay name="lesson"/><h2>{room.name}</h2><p>{room.instructor}</p>
        <p>{windowLabel(lesson, now)}</p>
        {lesson.done.length ? (
          <strong>Completed</strong>
        ) : (
          available && (
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                run(
                  () =>
                    api.call("rooms/" + room.id + "/complete", {
                      id: lesson.id,
                    }),
                  "Lesson completed",
                )
              }
            >
              Mark as complete
            </button>
          )
        )}
      </aside></div>
    </>
  );
}
export function Activity({
  room,
  task: t,
  now,
  dirty,
  run,
  busy,
}: Props & { task: Room["tasks"][number]; dirty: RefObject<boolean> }) {
  const w = t.work[0],
    available = statusOf(t, now) === "Available";
  const [editing, edit] = useState(false),
    [text, set] = useState(""),
    [attachment, attach] = useState<Change>(),
    [issue, warn] = useState(""),
    [progress, update] = useState(0);
  function clear() {
    edit(false);
    set("");
    attach(undefined);
    warn("");
    dirty.current = false;
  }
  const state = w
    ? w.grade !== undefined
      ? "Graded · " + w.grade + " / 100"
      : t.due && w.submitted && w.submitted > t.due
        ? "Submitted late"
        : "Submitted · Awaiting review"
    : "Not submitted";
  return (
    <div className="studyColumns">
      <section className="studyCard">
        <Media name={t.title} kind="Activities"/><h2>Activity details</h2>
        <p>{[t.term, windowLabel(t, now)].filter(Boolean).join(" · ")}</p>
        {t.due && <strong>Due {displayTime(t.due)}</strong>}
        {available && (
          <>
            <p className="studyText">{t.instructions}</p>
            {t.criteria && (
              <>
                <h3>Grading criteria</h3>
                <p className="studyText">{t.criteria}</p>
              </>
            )}
            {t.file && (
              <Attachment room={room.id} id={t.id} filename={t.fileName} />
            )}
          </>
        )}
      </section>
      <section className="studyCard">
        <h2>Your submission</h2>
        <strong>{state}</strong>
        {w && (!editing || !available || w.grade !== undefined) ? (
          <>
            <p className="studyText">{w.text}</p>
            {w.file && available && (
              <Attachment
                room={room.id}
                id={t.id}
                student={w.student}
                filename={w.fileName}
              />
            )}
            {w.feedback && (
              <>
                <h3>Feedback</h3>
                <p className="studyText">{w.feedback}</p>
              </>
            )}
            {available && w.grade === undefined && (
              <button
                onClick={() => {
                  edit(true);
                  set(w.text);
                }}
              >
                Edit submission
              </button>
            )}
          </>
        ) : (
          available && (
            <form
              className="studyStack"
              onSubmit={(event) => {
                event.preventDefault();
                void run(
                  async () => {
                    await api.call(
                      "rooms/" + room.id + "/" + (w ? "updateWork" : "turnIn"),
                      withFile({ id: t.id, text }, attachment, update),
                    );
                    clear();
                  },
                  w ? "Submission updated" : "Activity submitted",
                );
              }}
            >
              <label>
                Your answer
                <textarea
                  aria-label="Your answer"
                  required
                  maxLength={5000}
                  rows={7}
                  disabled={busy}
                  value={text}
                  onChange={(e) => {
                    set(e.target.value);
                    dirty.current = true;
                  }}
                />
              </label>
              <small>{text.length} / 5,000 characters</small>
              <UploadField
                value={attachment}
                change={(v) => {
                  attach(v);
                  dirty.current = true;
                }}
                existing={w?.fileName || (w?.file ? "Attachment" : undefined)}
                onIssue={warn}
                disabled={busy}
                progress={progress}
              />
              <div className="spread">
                {w && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (!dirty.current || (await confirmDiscard())) clear();
                    }}
                  >
                    Cancel
                  </button>
                )}
                <button
                  className="primary"
                  disabled={busy || !!issue || !text.trim()}
                >
                  {w ? "Update submission" : "Turn in"}
                </button>
              </div>
            </form>
          )
        )}
      </section>
    </div>
  );
}
export function Attempt({
  room,
  quiz: q,
  busy,
  run,
}: Omit<Props, "now"> & { quiz: Quiz }) {
  const [draft,write]=useState<string>();
  const [step, move] = useState(0),
    [now, tick] = useState(Date.now);
  const a = room.attempts.find((x) => x.quiz === q.id);
  useEffect(() => {
    if (a?.score !== undefined) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [a?.score]);
  const act = (op: string, data = {}) =>
    run(() => api.call("rooms/" + room.id + "/" + op, { id: q.id, ...data }));
  const available = statusOf(q, now) === "Available";
  if (!a)
    return (
      <div className="detailHero"><Media name={q.title} kind="Assessments"/><section className="summaryPanel">
        <h2>
          {q.type || "Quiz"} · {q.questionCount} questions
        </h2>
        <p>{windowLabel(q, now)}</p>

        <p>Passing threshold · {q.pass}%</p>
        <p>The timer continues if you leave this page.</p>
        <div className="checkout"><button
          className="primary"
          disabled={busy || !available}
          onClick={() => act("start")}
        >
          Start · {q.seconds} seconds
        </button></div>
      </section></div>
    );
  if (a.score !== undefined)
    return (
      <section className="studyCard">
        <Clay name="diploma"/><h2>
          Submitted · {a.score} / {a.possible??a.order.length}
        </h2>
        <strong>
          {a.score * 100 >= q.pass * (a.possible??a.order.length)
            ? "Passed"
            : "Below passing score"}
        </strong>
        <p>Passing threshold · {q.pass}%</p>
        {a.review?.map((x,i)=><details key={i}><summary>{x.prompt} · {x.correct ? "Correct" : x.earned>0 ? "Partial credit" : "Incorrect"}</summary><p>Your answer · {x.response||"Unanswered"}</p><p>Accepted · {x.expected}</p><p>{x.earned} / {x.points} {x.feedback}</p></details>)}
        {room.ledger.some((e) => e.ref === q.id && e.amount > 0) && (
          <p>1 merit point earned</p>
        )}
      </section>
    );
  const i = a.order[step],
    question = q.questions[i],
    left = Math.ceil((a.until - now) / 1000);
  if (left <= 0 || !available || !question)
    return (
      <section className="studyCard">
        <p>
          {left <= 0
            ? "Time is up. Your saved answers will be graded."
            : windowLabel(q, now)}
        </p>
        <button disabled={busy} onClick={() => run(async () => {})}>
          Refresh result
        </button>
      </section>
    );
  const value=draft??String(a.answers[i]??"");
  const unsaved=question.kind&&value!==String(a.answers[i]??"");
  const answered = Object.keys(a.answers).length,
    total = a.order.length;
  return (
    <div className="studyAttempt">
      <section className="studyCard">
        <div className="spread">
          <strong>
            Question {step + 1} of {total}
          </strong>
          <b className="studyTime" role="timer">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </b>
        </div>
        <progress max={total} value={step + 1} aria-label="Question progress" />
        <h2 className="studyText">{question.prompt}</h2>
        {question.kind&&<div className="stack"><small>{question.points??1} pt · {question.caseSensitive?"Match case":"Case insensitive"}</small><label>Your answer<input autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={500} value={value} disabled={busy} onChange={e=>write(e.target.value)}/></label>
          <button type="button" disabled={busy||!value.trim()||!unsaved} onClick={()=>{write(value.trim());void act("answer",{question:i,answer:value.trim(),version:a.version})}}>Save answer</button>
          {unsaved&&<button type="button" disabled={busy} onClick={()=>write(undefined)}>Discard edit</button>}</div>}
        {a.choices[i].map((j, k) => (
          <button
            key={j}
            className="studyChoice"
            disabled={busy}
            aria-pressed={a.answers[i] === j}
            onClick={() =>
              act("answer", { question: i, choice: j, version: a.version })
            }
          >
            {String.fromCharCode(65 + k)}. {question.choices[j]}
          </button>
        ))}
        <div className="spread">
          <button disabled={!step || busy || !!unsaved} onClick={() => {write(undefined);move(step - 1)}}>
            Previous
          </button>
          {step + 1 < total ? (
            <button
              className="primary"
              disabled={busy||!!unsaved}
              onClick={() => {write(undefined);move(step + 1)}}
            >
              Next
            </button>
          ) : (
            <button
              className="primary"
              disabled={busy||!!unsaved}
              onClick={async () => {
                if (
                  await confirmTask("submit",
                    "Submit answers?",
                    "Submit",
                    answered + " of " + total + " answered",
                  )
                )
                  await act("submit", { version: a.version });
              }}
            >
              Submit answers
            </button>
          )}
        </div>
      </section>
      <aside className="studyCard">
        <h2>Review answers</h2>
        <span role="status">
          {busy
            ? "Saving…"
            : answered + (answered === 1 ? " answer saved" : " answers saved")}
        </span>
        <div className="studyNumbers">
          {a.order.map((index, n) => (
            <button
              key={index}
              disabled={busy||!!unsaved}
              aria-label={
                "Question " +
                (n + 1) +
                (a.answers[index] === undefined ? ", unanswered" : ", answered")
              }
              data-saved={a.answers[index] !== undefined}
              aria-current={step === n ? "step" : undefined}
              onClick={() => {write(undefined);move(n)}}
            >
              {n + 1}
            </button>
          ))}
        </div>
        {q.file && <Attachment room={room.id} id={q.id} />}
      </aside>
    </div>
  );
}
