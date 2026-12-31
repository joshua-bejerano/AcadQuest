import {
  VisibilityControls,
  VisibilityStatus,
} from "../../components/Visibility";
import {
  statusOf,
  scheduleValues,
  scheduleFields,
  windowLabel,
  displayTime,
} from "../../../../../packages/shared/access";
import React from "react";
import type { Room } from "../../../../../packages/shared";
import { FileText } from "lucide-react";
import { api } from "../../services/api";
import { href } from "../../routes/routes";
import { Segments } from "../../components/Controls";
export function ActivitiesPage({
  r,
  student,
  status,
  segment,
  tab,
  resource,
  list,
  members,
  match,
  empty,
  name,
  action,
  form,
  run,
  remove,
}: {
  r: Room;
  student?: string;
  status: string;
  segment: (x: string) => void;
  tab: string;
  resource: string | undefined;
  list: (items: React.ReactNode[], text?: string) => React.ReactNode;
  members: Room["members"];
  match: (x: string) => boolean;
  empty: (text: string) => React.ReactNode;
  name: (id: string) => string | undefined;
  action: (op: string, data: object) => Promise<unknown>;
  form: import("../../components/ActionForm").RecordForm;
  run: (fn: () => Promise<unknown>, silent?: boolean) => Promise<void>;
  remove: (id: string, title: string) => void;
}) {
  const taskStatus = (t: Room["tasks"][number]) =>
    t.work.some((w) => w.grade === undefined)
      ? "For grading"
      : t.work.length && t.work.length >= members.length
        ? "Completed"
        : "Ongoing";
  return (
    <>
      {tab === "Activities" && (
        <Segments
          options={[
            "All",
            "Draft",
            "Scheduled",
            "Available",
            "Closed",
            "Ongoing",
            "For grading",
            "Completed",
          ]}
          current={status}
          set={segment}
        />
      )}
      {list(
        r.tasks
          .filter((t) =>
            tab === "Submissions"
              ? t.id === resource
              : match(t.title) &&
                (status === "All" ||
                  statusOf(t) === status ||
                  (!t.draft && taskStatus(t) === status)),
          )
          .map((t) => (
            <details
              className="activityRecord"
              key={t.id}
              open={tab === "Submissions"}
            >
              <summary>
                <span className="summary">
                  <FileText />
                  <b>{t.title}</b>
                  <VisibilityStatus item={t} />
                  {tab === "Submissions" && <small>{r.name}</small>}
                  <small>
                    {t.work.length} / {members.length} submitted
                  </small>
                  <span className="badge">{windowLabel(t)}</span>
                  {!t.draft && <small>{taskStatus(t)}</small>}
                </span>
              </summary>
              <div className="activityBrief">
                <strong>
                  {t.due ? "Due " + displayTime(t.due) : "No deadline"}
                </strong>
                {!!t.instructions && (
                  <>
                    <h3>Instructions</h3>
                    <p>{t.instructions}</p>
                  </>
                )}
                {!!t.criteria && (
                  <>
                    <h3>Grading criteria</h3>
                    <p>{t.criteria}</p>
                  </>
                )}
                <small>
                  Written answer required · Optional PDF or image up to 8 MB
                </small>
              </div>
              {tab === "Activities" && (
                <a href={href("Submissions", r.id, t.id)}>Review submissions</a>
              )}
              <VisibilityControls item={t} noun="activity" />
              <button
                className="link destructive"
                onClick={() => remove(t.id, t.title)}
              >
                Delete activity
              </button>

              {form(
                "Edit activity",
                [
                  "title",
                  "instructions",
                  "criteria",
                  "start",
                  "end",
                  "due",
                  "term",
                  "draft",
                  "file",
                ],
                (d, wrap) =>
                  action(
                    "updateActivity",
                    wrap({
                      id: t.id,
                      title: d.title,
                      instructions: d.instructions,
                      criteria: d.criteria,
                      term: d.term || undefined,
                      draft: d.draft === "yes",
                      ...scheduleValues(d),
                    }),
                  ),
                {
                  title: t.title,
                  instructions: t.instructions || "",
                  criteria: t.criteria || "",
                  term: t.term || "",
                  ...scheduleFields(t),
                  draft: t.draft ? "yes" : "no",
                  file: t.fileName || "",
                },
              )}
              {t.file && (
                <button
                  onClick={() =>
                    run(
                      async () =>
                        location.assign(
                          (await api.call("files/" + r.id + "/" + t.id, {}))
                            .url,
                        ),
                      true,
                    )
                  }
                >
                  <FileText size={18} /> Open {t.fileName || "attachment"}
                </button>
              )}
              <h3>
                Submissions · {t.work.length} of {members.length}
              </h3>
              {!t.work.length && empty("Waiting for submissions")}
              {student && !t.work.some((w) => w.student === student) && (
                <p role="alert">This submission is no longer available.</p>
              )}
              {t.work.map((w) => (
                <section
                  className="submissionReview"
                  key={w.student}
                  data-target={student === w.student || undefined}
                >
                  <div>
                    <h3>
                      {name(w.student)} · {w.grade ?? "Ungraded"}
                    </h3>
                    {!!w.submitted && (
                      <small>
                        {t.due && w.submitted > t.due ? "Late" : "Submitted"} ·{" "}
                        {displayTime(w.submitted)}
                      </small>
                    )}
                    {!!w.text && <p>{w.text}</p>}
                    {w.file && (
                      <button
                        onClick={() =>
                          run(
                            async () =>
                              location.assign(
                                (
                                  await api.call("files/" + r.id + "/" + t.id, {
                                    student: w.student,
                                  })
                                ).url,
                              ),
                            true,
                          )
                        }
                      >
                        Download {w.fileName || "attachment"}
                      </button>
                    )}
                    {w.file && (
                      <>
                        <VisibilityStatus item={{ ...w, id: t.id }} />
                        <VisibilityControls
                          item={{ ...w, id: t.id }}
                          noun="submission"
                        />
                      </>
                    )}
                  </div>
                  <div>
                    {!!w.feedback && (
                      <>
                        <strong>Feedback</strong>
                        <p>{w.feedback}</p>
                      </>
                    )}
                    {form(
                      w.grade === undefined
                        ? "Grade submission"
                        : "Update grade",
                      ["grade", "feedback"],
                      (d) =>
                        action("grade", {
                          ...d,
                          id: t.id,
                          student: w.student,
                        }),
                      {
                        grade: String(w.grade ?? ""),
                        feedback: w.feedback || "",
                      },
                      "Save grade",
                      [name(w.student), t.title].filter(Boolean).join(" · "),
                    )}
                  </div>
                </section>
              ))}
            </details>
          )),
      )}
    </>
  );
}
