import { lessonLabel } from "../../../../packages/shared/access";
import { StatusFilter } from "../Selection";
import { DataTable } from "../DataTable";
import {
  answerReview,
  totalPoints,
} from "../../../../packages/shared/identification";
import { openProfile, openConversation } from "../Directory";
import { api } from "../session";
import type { QuickAction } from "../QuickActions";
import {
  visibilityActions,
  type Resource,
} from "../../../../packages/shared/visibility";
import { Plus, ClipboardList } from "lucide-react-native";
import { useDialog } from "../Sheet";
import { router } from "expo-router";
import { Thumbnail } from "../../Discovery";
import { Avatar } from "../Headers";
import { RewardImage } from "../RewardImage";
import { Category } from "../Category";
import { Disclosure } from "../Classroom";
import { VisibilityControls, availability } from "./Visibility";
import type { EditorItem } from "./Editor";
import { Text } from "../../Type";
import React, { useState } from "react";
import { wallet, type Room } from "../../../../packages/shared";
import { RecordSheet } from "./RecordSheet";
import {
  scheduleFields,
  scheduleValues,
  displayTime,
  windowLabel,
} from "../../../../packages/shared/access";
import { MaterialLink } from "../MaterialPicker";
import { s } from "../../ui";
import { Button, type Run } from "../controls";
export type Action = (op: string, body: object, after?: () => void) => void;
function isOwner(room: Room) {
  return api.isTeacher() && room.owner === api.profile()?.id;
}
function ownerActions(room: Room, actions: QuickAction[]) {
  return isOwner(room) ? actions : [];
}
function resourceActions(
  room: Room,
  item: Resource,
  noun: string,
  op: string,
  confirmation: string,
  act: Action,
  edit?: () => void,
) {
  const actions: QuickAction[] = visibilityActions(item, noun).map(
    ({ label, payload }) => ({
      label,
      icon: payload.hidden ? "eye.slash" : "eye",
      run: () => act("visibility", payload),
    }),
  );
  if (edit) actions.unshift({ label: "Edit", icon: "pencil", run: edit });
  actions.push({
    label: "Delete " + noun,
    icon: "trash",
    confirmation,
    run: () => act(op, { id: item.id }),
  });
  return ownerActions(room, actions);
}
export function ClassroomForm({
  shortcut,
  room,
  save,
}: {
  shortcut?: boolean;
  room?: Room;
  save: (body: object, done: () => void) => void;
}) {
  return (
    <RecordSheet
      trigger={shortcut ? { label: "Create Class", icon: Plus } : undefined}
      primary={!room}
      title={room ? "Edit classroom" : "New classroom"}
      fields={["name", "section", "year", "semester"]}
      initial={{
        name: room?.name || "",
        section: room?.section || "",
        year: room?.year || "",
        semester: room?.semester || "",
      }}
      submit={room ? "Save changes" : "Create classroom"}
      save={save}
    />
  );
}
export function People({
  enrolled,
  r,
  act,
  grades,
  target,
}: {
  target?: string;
  enrolled?: boolean;
  r: Room;
  act: Action;
  grades: boolean;
}) {
  const [status, filter] = useState(enrolled ? "Enrolled" : "All");
  const rows = grades ? r.members.filter((m) => m.active)
    : status === "All" ? r.members : r.members.filter((m) => m.active === (status === "Enrolled"));
  return (
    <>
      {!grades && !!r.members.length && <StatusFilter title="Student status" items={["All","Enrolled","Pending"]} value={status} onChange={filter}/>}
      {!rows.length && <Text>{grades ? "No enrolled students yet." : "No matching students."}</Text>}
      {!!rows.length && (
        <DataTable
          search={false}
          label={grades ? "Grades" : "Students"}
          key={status}
          rows={rows}
          initial={rows.findIndex((m) => m.id === target)}
          describe={(m) => m.name}
          render={(m) => (
            <Disclosure
              leading={<Avatar name={m.name} photo={m.photo} />}
              actions={ownerActions(r, [
                {
                  label: "View profile",
                  icon: "person",
                  run: () => openProfile(m.id),
                },
                ...(m.active
                  ? [{ label: "Message", run: () => openConversation(m.id) }]
                  : []),
              ])}
              key={m.id}
              title={m.name}
              role="Student"
              detail={
                m.active
                  ? grades
                    ? "View grades"
                    : "Enrolled"
                  : "Enrollment request"
              }
              initial={m.id === target}
            >
              <Button label="View profile" onPress={() => openProfile(m.id)} />
              {m.active ? (
                <>
                  <Text style={s.note}>
                    {wallet(r, m.id).available} points available
                  </Text>
                  {grades && (
                    <>
                      {r.attempts
                        .filter((x) => x.student === m.id)
                        .map((x) => (
                          <Text key={x.quiz}>
                            {r.quizzes.find((q) => q.id === x.quiz)?.title} ·{" "}
                            {x.score === undefined
                              ? "In progress"
                              : x.score +
                                " / " +
                                (x.possible ?? x.order.length)}
                          </Text>
                        ))}
                      {r.tasks.map((t) => (
                        <Text key={t.id}>
                          {t.title} ·{" "}
                          {t.work.find((w) => w.student === m.id)?.grade ??
                            "No grade"}
                        </Text>
                      ))}
                    </>
                  )}
                </>
              ) : (
                <>
                  <Button
                    label="Approve enrollment"
                    onPress={() => act("approveStudent", { id: m.id })}
                  />
                  <Button
                    label="Reject request"
                    onPress={() => act("rejectStudent", { id: m.id })}
                  />
                </>
              )}
            </Disclosure>
          )}
        />
      )}
    </>
  );
}
type Task = Room["tasks"][number];
function Submission({
  selected,
  r,
  t,
  w,
  act,
  run,
}: {
  r: Room;
  t: Task;
  w: Task["work"][number];
  selected?: boolean;
  act: Action;
  run: Run;
}) {
  return (
    <Disclosure
      initial={selected}
      title={r.members.find((m) => m.id === w.student)?.name || "Student"}
      detail={availability(
        { ...w, id: t.id },
        w.grade === undefined ? "Ungraded" : w.grade + " / 100",
      )}
    >
      <Text selectable style={s.body}>
        {w.text}
      </Text>
      {!!w.feedback && (
        <>
          <Text style={s.label}>Feedback</Text>
          <Text style={s.body}>{w.feedback}</Text>
        </>
      )}
      {w.submitted && (
        <Text style={s.note}>
          {t.due && w.submitted > t.due ? "Late · " : ""}
          {displayTime(w.submitted)}
        </Text>
      )}
      {w.file && (
        <>
          <MaterialLink
            run={run}
            room={r.id}
            item={t}
            student={w.student}
            filename={w.fileName}
          />
          <VisibilityControls
            item={{ ...w, id: t.id }}
            noun="submission"
            act={act}
          />
        </>
      )}
      <RecordSheet
        title={w.grade === undefined ? "Grade submission" : "Update grade"}
        fields={["grade", "feedback"]}
        initial={{ grade: String(w.grade ?? ""), feedback: w.feedback || "" }}
        submit="Save grade"
        save={(data, done) =>
          act("grade", { ...data, id: t.id, student: w.student }, done)
        }
      />
    </Disclosure>
  );
}
export function ActivityForm({
  task,
  act,
  shortcut,
}: {
  task?: Task;
  act: Action;
  shortcut?: boolean;
}) {
  return (
    <RecordSheet
      trigger={
        shortcut ? { label: "Create Activity", icon: ClipboardList } : undefined
      }
      primary={!task && !shortcut}
      title={task ? "Edit activity" : "New activity"}
      fields={[
        "title",
        "instructions",
        "criteria",
        "term",
        "draft",
        "start",
        "end",
        "due",
        "file",
      ]}
      initial={{
        title: task?.title || "",
        instructions: task?.instructions || "",
        criteria: task?.criteria || "",
        ...scheduleFields(task),
        term: task?.term || "",
        draft: task?.draft ? "Draft" : "Published",
        file: task?.fileName || "",
      }}
      submit={task ? "Save changes" : "Save activity"}
      save={(data, done, wrap) =>
        act(
          task ? "updateActivity" : "activity",
          wrap({
            id: task?.id,
            title: data.title,
            instructions: data.instructions,
            criteria: data.criteria,
            term: data.term || undefined,
            ...scheduleValues(data),
            draft: data.draft === "Draft",
          }),
          done,
        )
      }
    />
  );
}
export function Activities({
  student,
  r,
  target,
  act,
  run,
}: {
  r: Room;
  act: Action;
  run: Run;
  target?: string;
  student?: string;
}) {
  const [open, show] = useState(target || "");
  const notify = useDialog();
  return (
    <>
      <ActivityForm act={act} />
      {!r.tasks.length && <Text style={s.note}>No activities yet.</Text>}
      {r.tasks.map((t) => (
        <Disclosure
          actions={resourceActions(
            r,
            t,
            "activity",
            "deleteActivity",
            "All submissions and attached files will be removed.",
            act,
          )}
          leading={<Category name="Activities" />}
          title={t.title}
          key={t.id}
          detail={availability(t, windowLabel(t))}
          initial={t.id === target}
        >
          {!!t.term && <Text style={s.note}>{t.term}</Text>}
          {student &&
            t.id === target &&
            t.work.map((w) =>
              w.student === student ? (
                <Submission
                  key={w.student}
                  selected
                  {...{ r, t, w, act, run }}
                />
              ) : null,
            )}
          {!!t.instructions && (
            <>
              <Text style={s.label}>Instructions</Text>
              <Text selectable style={s.body}>
                {t.instructions}
              </Text>
            </>
          )}
          {!!t.criteria && (
            <>
              <Text style={s.label}>Grading criteria</Text>
              <Text selectable style={s.body}>
                {t.criteria}
              </Text>
            </>
          )}
          {!isOwner(r) && (
            <VisibilityControls item={t} noun="activity" act={act} />
          )}
          {t.file && <MaterialLink room={r.id} item={t} run={run} />}
          {!!t.due && <Text style={s.note}>Due {displayTime(t.due)}</Text>}
          <ActivityForm act={act} task={t} />
          {!isOwner(r) && (
            <Button
              label="Delete activity"
              destructive
              onPress={() =>
                notify(
                  "Delete this activity?",
                  "All student submissions and attached files will be removed.",
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Delete activity",
                      style: "destructive",
                      onPress: () => act("deleteActivity", { id: t.id }),
                    },
                  ],
                )
              }
            />
          )}
          <Button
            label={
              t.work.length +
              (t.work.length === 1 ? " submission · " : " submissions · ") +
              t.work.filter((w) => w.grade === undefined).length +
              " to grade"
            }
            onPress={() => show(open === t.id ? "" : t.id)}
          />
          {open === t.id && (
            <>
              {t.work.map((w) =>
                w.student === student && t.id === target ? null : (
                  <Submission key={w.student} {...{ r, t, w, act, run }} />
                ),
              )}
              {r.members
                .filter(
                  (m) => m.active && !t.work.some((w) => w.student === m.id),
                )
                .map((m) => (
                  <Text key={m.id}>
                    {m.name} ·{" "}
                    {t.due && Date.now() > t.due ? "Missing" : "Pending"}
                  </Text>
                ))}
            </>
          )}
        </Disclosure>
      ))}
    </>
  );
}
export function Rewards({
  r,
  act,
  target,
}: {
  r: Room;
  act: Action;
  target?: string;
}) {
  const notify = useDialog();
  const student = (id: string) => r.members.find((m) => m.id === id)?.name;
  const reviewing = target && r.claims[0]?.id === target;
  const claims = r.claims.map((x) => (
    <Disclosure
      key={x.id}
      initial={x.id === target}
      title={student(x.student) + " · " + x.title}
      detail={x.status}
    >
      <Text>
        {x.cost} pts · {x.status}
      </Text>
      {x.status === "pending" && (
        <>
          <Button
            label="Approve"
            onPress={() => act("approve", { id: x.id })}
          />
          <Button label="Reject" onPress={() => act("reject", { id: x.id })} />
        </>
      )}
      {x.status === "approved" && (
        <>
          <RecordSheet
            title="Apply privilege"
            fields={["voucher", "record"]}
            submit="Verify and consume"
            save={(data, done) => act("consume", { ...data, id: x.id }, done)}
          />
        </>
      )}
    </Disclosure>
  ));
  return (
    <>
      <RecordSheet
        primary
        title="New reward"
        fields={["title", "cost", "file"]}
        submit="Offer reward"
        save={(d, done, wrap) => act("reward", wrap(d), done)}
      />
      {reviewing && claims}
      {r.rewards.map((x) => (
        <Disclosure
          actions={ownerActions(r, [
            {
              label: "Retire reward",
              icon: "archivebox",
              confirmation: x.title,
              run: () => act("retireReward", { id: x.id }),
            },
          ])}
          leading={
            <RewardImage file={x.file} size={44}>
              <Category name="Reward" />
            </RewardImage>
          }
          key={x.id}
          title={x.title}
          detail={x.cost + " pts"}
          initial={x.id === target}
        >
          <RecordSheet
            title="Edit reward"
            fields={["title", "cost", "file"]}
            initial={{
              title: x.title,
              cost: String(x.cost),
              file: x.fileName || "",
            }}
            submit="Save changes"
            save={(d, done, wrap) =>
              act("updateReward", wrap({ ...d, id: x.id }), done)
            }
          />
          {!isOwner(r) && (
            <Button
              label={"Retire " + x.title + " · " + x.cost + " pts"}
              onPress={() =>
                notify("Retire this reward?", x.title, [
                  { text: "Cancel" },
                  {
                    text: "Retire",
                    style: "destructive",
                    onPress: () => act("retireReward", { id: x.id }),
                  },
                ])
              }
            />
          )}
        </Disclosure>
      ))}
      {!reviewing && claims}
      <Disclosure title="Merit balances">
        {r.members
          .filter((m) => m.active)
          .map((m) => (
            <Text key={m.id}>
              {m.name} · {wallet(r, m.id).available} available
            </Text>
          ))}
        {r.ledger
          .slice()
          .reverse()
          .map((x, i) => (
            <Text key={i} style={s.note}>
              {displayTime(x.time)} · {student(x.student)} · {x.amount} points ·{" "}
              {x.reserved} reserved
            </Text>
          ))}
      </Disclosure>
    </>
  );
}
export function Published({
  edit,
  r,
  act,
  run,
  quiz,
  target,
}: {
  target?: string;
  r: Room;
  act: Action;
  run: Run;
  quiz: boolean;
  edit: (item: EditorItem) => void;
}) {
  const notify = useDialog();
  const editAssessment = (q: Room["quizzes"][number]) =>
    edit({
      id: q.id,
      room: r.id,
      kind: "quiz",
      version: 0,
      title: q.title,
      questions: q.questions,
      type: q.type || "Quiz",
      term: q.term,
      start: q.start,
      end: q.end,
      fileName: q.fileName,
      seconds: String(q.seconds),
      minutes: String(
        Math.max(1, Math.ceil((q.end - (q.start ?? Date.now())) / 60000)),
      ),
      pass: String(q.pass),
      original: JSON.stringify(q),
    });
  const editLesson = (l: Room["lessons"][number]) =>
    edit({
      id: l.id,
      title: l.title,
      hidden: l.hidden,
      body: l.body,
      format: l.format,
      videoUrl: l.videoUrl,
      start: l.start,
      end: l.end,
      fileName: l.fileName || (l.file ? "PDF" : undefined),
      kind: "lesson",
      room: r.id,
      version: 0,
      term: l.term,
      original: JSON.stringify(l),
    });
  if (!quiz)
    return (
      <>
        {r.lessons.map((l) => (
          <Disclosure
            actions={resourceActions(
              r,
              l,
              "lesson",
              "deleteLesson",
              "The lesson and attached files will be removed.",
              act,
              () => editLesson(l),
            )}
            leading={<Thumbnail kind="lesson" name={l.title} />}
            key={l.id}
            title={l.title}
            detail={availability(l, lessonLabel(l))}
            initial={l.id === target}
          >
            {!isOwner(r) && (
              <VisibilityControls item={l} noun="lesson" act={act} />
            )}
            <Text style={s.note}>
              {[l.term, l.done.length + " completed"]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            <Text style={s.body}>{l.body}</Text>
            <Button label="Edit lesson" onPress={() => editLesson(l)} />
            {!isOwner(r) && (
              <Button
                label="Delete lesson"
                destructive
                onPress={() =>
                  notify(
                    "Delete this lesson?",
                    "The lesson and its attached files will be removed.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete lesson",
                        style: "destructive",
                        onPress: () => act("deleteLesson", { id: l.id }),
                      },
                    ],
                  )
                }
              />
            )}
            {l.file && (
              <Button
                label="View material"
                onPress={() =>
                  router.push({
                    pathname: "/teaching-lesson",
                    params: { roomId: r.id, item: l.id },
                  })
                }
              />
            )}
          </Disclosure>
        ))}
      </>
    );
  return (
    <>
      {r.quizzes.map((q) => (
        <Disclosure
          actions={resourceActions(
            r,
            q,
            "assessment",
            q.type === "Exam" ? "deleteExam" : "deleteQuiz",
            "All attempts and merit awards for this assessment will be removed.",
            act,
            !q.final &&
              q.end > Date.now() &&
              !r.attempts.some((a) => a.quiz === q.id)
              ? () => editAssessment(q)
              : undefined,
          )}
          leading={<Category name="Exam" />}
          key={q.id}
          title={q.title}
          detail={availability(q, q.final ? "Finalized" : windowLabel(q))}
          initial={q.id === target}
        >
          {!isOwner(r) && (
            <VisibilityControls item={q} noun="assessment" act={act} />
          )}
          <Text>
            {[
              q.type || "Quiz",
              q.term,
              q.questions.length +
                (q.questions.length === 1 ? " question" : " questions"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Text style={s.note}>{q.seconds} seconds per attempt</Text>
          {q.file && <MaterialLink room={r.id} item={q} run={run} />}
          {!q.final && (
            <RecordSheet
              title="Edit access period"
              requireEnd
              fields={["start", "end"]}
              initial={scheduleFields(q)}
              submit="Save schedule"
              save={(data, done) =>
                act("scheduleQuiz", { id: q.id, ...scheduleValues(data) }, done)
              }
            />
          )}
          {!q.final &&
            q.end > Date.now() &&
            !r.attempts.some((a) => a.quiz === q.id) && (
              <Button
                label="Edit assessment"
                onPress={() => editAssessment(q)}
              />
            )}
          {!isOwner(r) && (
            <Button
              label={"Delete " + (q.type === "Exam" ? "exam" : "quiz")}
              destructive
              onPress={() =>
                notify(
                  "Delete this assessment?",
                  "All attempts and merit awards for this assessment will be removed.",
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Delete assessment",
                      style: "destructive",
                      onPress: () =>
                        act(q.type === "Exam" ? "deleteExam" : "deleteQuiz", {
                          id: q.id,
                        }),
                    },
                  ],
                )
              }
            />
          )}
          <DataTable
            label="Leaderboard"
            rows={r.attempts
              .filter((a) => a.quiz === q.id)
              .sort(
                (a, b) =>
                  (b.score ?? -1) - (a.score ?? -1) ||
                  (b.tie || 0) - (a.tie || 0),
              )}
            describe={(a) =>
              r.members.find((m) => m.id === a.student)?.name || "Student"
            }
            render={(a) => (
              <Disclosure
                key={a.student}
                title={
                  r.members.find((m) => m.id === a.student)?.name || "Student"
                }
                detail={
                  (a.score ?? "In progress") + " / " + totalPoints(q.questions)
                }
              >
                {a.score !== undefined &&
                  a.order.map((i) => {
                    const x = answerReview(q.questions[i], a, i);
                    return (
                      <React.Fragment key={i}>
                        <Text style={s.label}>{x.prompt}</Text>
                        <Text>
                          {x.response || "Unanswered"} ·{" "}
                          {x.correct
                            ? "Correct"
                            : x.earned > 0
                              ? "Partial credit"
                              : "Incorrect"}
                        </Text>
                        <Text style={s.note}>Accepted · {x.expected}</Text>
                        <Text style={s.note}>
                          {x.earned} / {x.points} · {x.feedback}
                        </Text>
                        {!q.final && (
                          <Button
                            label={
                              x.correct ? "Mark incorrect" : "Mark correct"
                            }
                            onPress={() =>
                              act("markAnswer", {
                                id: q.id,
                                student: a.student,
                                question: i,
                                version: a.version,
                                correct: !x.correct,
                              })
                            }
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
              </Disclosure>
            )}
          />
          {q.final ? (
            <Text>Finalized</Text>
          ) : q.end > Date.now() ? (
            <Button
              label="Close assessment"
              onPress={() =>
                notify("End all attempts now?", q.title, [
                  { text: "Cancel" },
                  {
                    text: "End attempts",
                    style: "destructive",
                    onPress: () => act("close", { id: q.id }),
                  },
                ])
              }
            />
          ) : (
            <Button
              label="Finalize rankings and awards"
              onPress={() => act("finalize", { id: q.id })}
            />
          )}
        </Disclosure>
      ))}
    </>
  );
}
