import {
  VisibilityControls,
  VisibilityStatus,
} from "../../components/Visibility";
import { windowLabel, statusOf } from "../../../../../packages/shared/access";
import React from "react";
import type { Room } from "../../../../../packages/shared";
import { href } from "../../routes/routes";
import { Segments } from "../../components/Controls";
import { FileText } from "lucide-react";
export function LessonsPage({
  r,
  status,
  segment,
  match,
  list,
  empty,
  draftList,
  remove,
  busy,
}: {
  r: Room;
  status: string;
  segment: (x: string) => void;
  match: (x: string) => boolean;
  list: (items: React.ReactNode[], text?: string) => React.ReactNode;
  empty: (text: string) => React.ReactNode;
  draftList: React.ReactNode;
  remove: (id: string, title: string) => void;
  busy: boolean;
}) {
  return (
    <>
      <Segments
        options={["All", "Draft", "Scheduled", "Available", "Closed"]}
        current={status}
        set={segment}
      />
      {["Draft", "All"].includes(status) && draftList}
      {status === "Draft" && !draftList && empty("No drafts")}
      {status !== "Draft" &&
        list(
          r.lessons
            .filter(
              (l) =>
                match(l.title) && (status === "All" || status === statusOf(l)),
            )
            .map((l) => (
              <article className="lessonItem" key={l.id}>
                <a
                  className="lessonLink"
                  href={href("Lesson viewer", r.id, l.id)}
                >
                  <span
                    className={
                      "lessonFileIcon " +
                      (/\.docx$/i.test(l.fileName || "") ? "word" : "pdf")
                    }
                    aria-label={
                      /\.docx$/i.test(l.fileName || "")
                        ? "Word document"
                        : "PDF document"
                    }
                  >
                    <FileText aria-hidden />
                  </span>
                  <span className="lessonCopy">
                    <b>{l.title}</b>
                    <span className="lessonDescription">{l.body}</span>
                  </span>
                  {l.term && <small className="lessonTerm">{l.term}</small>}
                  <span className={"badge " + statusOf(l)}>
                    {windowLabel(l)}
                  </span>
                </a>
                <div className="lessonActions">
                  <VisibilityStatus item={l} />
                  <small>{l.done.length} completed</small>
                  <VisibilityControls item={l} noun="lesson" />
                  <a href={href("Lesson editor", r.id, l.id)}>Edit lesson</a>
                  <button
                    className="link destructive"
                    disabled={busy}
                    onClick={() => remove(l.id, l.title)}
                  >
                    Delete lesson
                  </button>
                </div>
              </article>
            )),
        )}
    </>
  );
}
