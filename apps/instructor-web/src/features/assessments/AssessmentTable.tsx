import {
  VisibilityControls,
  VisibilityStatus,
} from "../../components/Visibility";
import { api } from "../../services/api";
import {
  scheduleFields,
  scheduleValues,
  displayTime,
} from "../../../../../packages/shared/access";
import React, { useState } from "react";
import {
  ClipboardCheck,
  FileText,
  ChevronRight,
  Clock,
  CircleCheck,
  ChevronLeft,
} from "lucide-react";
import type { Room } from "../../../../../packages/shared";
import { href, param } from "../../routes/routes";
export function AssessmentTable({
  room,
  query,
  status,
  form,
  action,
  set,
  remove,
}: {
  room: Room;
  query: string;
  status: string;
  form: import("../../components/ActionForm").RecordForm;
  action: (op: string, data: object) => Promise<unknown>;
  set: (x: string) => void;
  remove: (id: string, title: string) => void;
}) {
  const [fileError, fileWarn] = useState("");
  const params = new URLSearchParams(location.search);
  const [page, move] = useState(
      Math.max(0, parseInt(params.get("page") || "1") - 1 || 0),
    ),
    [sort, choose] = useState(params.get("sort") || "");
  const turn = (x: number) => {
    move(x);
    param("page", String(x + 1));
  };
  const order = (x: string) => {
    choose(x);
    param("sort", x);
  };
  const state = (q: Room["quizzes"][number]) =>
    q.final
      ? "Finalized"
      : q.end > Date.now()
        ? q.start && q.start > Date.now()
          ? "Scheduled"
          : "Available"
        : "Closed";
  const rows = room.quizzes
    .filter(
      (q) =>
        q.title.toLowerCase().includes(query.trim().toLowerCase()) &&
        (status === "All" || status === state(q)),
    )
    .sort(
      (a, b) =>
        (sort.startsWith("-") ? -1 : 1) *
        (sort.endsWith("Title")
          ? a.title.localeCompare(b.title)
          : sort.endsWith("Closes")
            ? a.end - b.end
            : sort.endsWith("Status")
              ? state(a).localeCompare(state(b))
              : 0),
    );
  const pages = Math.max(1, Math.ceil(rows.length / 5)),
    start = Math.min(page, pages - 1) * 5;
  return (
    <>
      {fileError && <small role="alert">{fileError}</small>}
      <Metrics
        items={(
          [
            ["All", FileText],
            ["Available", CircleCheck],
            ["Closed", Clock],
            ["Finalized", ClipboardCheck],
          ] as const
        ).map(([x, I]) => [
          I,
          room.quizzes.filter((q) => x === "All" || state(q) === x).length,
          x === "All" ? "Total Assessments" : x,
        ])}
      />
      <div className="segments filters">
        {["All", "Draft", "Scheduled", "Available", "Closed", "Finalized"].map(
          (x) => (
            <button
              key={x}
              aria-pressed={x === status}
              onClick={() => {
                turn(0);
                set(x);
              }}
            >
              {x}
            </button>
          ),
        )}
      </div>
      {status !== "Draft" && (
        <>
          <div className="table exams" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  {["Title", "Class", "Closes", "Status", "Actions"].map(
                    (x) => (
                      <th
                        key={x}
                        aria-sort={
                          sort === x
                            ? "ascending"
                            : sort === "-" + x
                              ? "descending"
                              : "none"
                        }
                      >
                        {["Class", "Actions"].includes(x) ? (
                          x
                        ) : (
                          <button
                            onClick={() => order(sort === x ? "-" + x : x)}
                          >
                            {x}{" "}
                            {sort === x ? "↑" : sort === "-" + x ? "↓" : "↕"}
                          </button>
                        )}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.slice(start, start + 5).map((q) => (
                  <React.Fragment key={q.id}>
                    <tr>
                      <td>
                        <div className="inline">
                          <FileText />
                          <div>
                            <b>{q.title}</b>
                            <VisibilityStatus item={q} />
                            <small>
                              {q.questions.length}{" "}
                              {q.questions.length === 1
                                ? "question"
                                : "questions"}{" "}
                              · {q.type || "Quiz"} · {q.seconds}s · {q.term}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td data-label="Class">{room.name}</td>
                      <td data-label="Closes">{displayTime(q.end)}</td>
                      <td data-label="Status">
                        <span className={"badge " + state(q)}>
                          ● {state(q)}
                        </span>
                      </td>
                      <td>
                        <div className="inline">
                          <a
                            href={href("Assessment results", room.id, q.id)}
                            role="button"
                          >
                            Results
                          </a>
                          <VisibilityControls item={q} noun="assessment" />
                          {q.file && (
                            <button
                              className="link"
                              onClick={async () => {
                                fileWarn("");
                                try {
                                  location.assign(
                                    (
                                      await api.call(
                                        "files/" + room.id + "/" + q.id,
                                        {},
                                      )
                                    ).url,
                                  );
                                } catch (e) {
                                  fileWarn((e as Error).message);
                                }
                              }}
                            >
                              Material
                            </button>
                          )}
                          {!q.final &&
                            form(
                              "Schedule",
                              ["start", "end"],
                              (d) =>
                                action("scheduleQuiz", {
                                  id: q.id,
                                  ...scheduleValues(d),
                                }),
                              scheduleFields(q),
                              "Save schedule",
                              q.title,
                            )}
                          {["Scheduled", "Available"].includes(state(q)) &&
                            !room.attempts.some((a) => a.quiz === q.id) && (
                              <a
                                href={href("Assessment editor", room.id, q.id)}
                              >
                                Edit
                              </a>
                            )}
                          <button
                            className="link destructive"
                            onClick={() => remove(q.id, q.title)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            {!rows.length && (
              <div className="empty">No matching assessments</div>
            )}
          </div>
          <div className="spread">
            <small>
              Showing {rows.length ? start + 1 : 0}–
              {Math.min(rows.length, start + 5)} of {rows.length} assessments
            </small>
            <div className="inline">
              <button
                aria-label="Previous"
                disabled={!start}
                onClick={() => turn(start / 5 - 1)}
              >
                <ChevronLeft />
              </button>
              {start / 5 + 1} / {pages}
              <button
                aria-label="Next"
                disabled={start + 5 >= rows.length}
                onClick={() => turn(start / 5 + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
function Metrics({
  items,
}: {
  items: [import("lucide-react").LucideIcon, number, string][];
}) {
  return (
    <div className="totals">
      {items.map(([Icon, count, label]) => (
        <div key={label}>
          <Icon aria-hidden />
          <div>
            <strong>{count.toLocaleString()}</strong>
            <small>{label}</small>
          </div>
        </div>
      ))}
    </div>
  );
}
