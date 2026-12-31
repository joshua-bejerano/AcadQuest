import { lessonDate } from "../../../../../packages/shared/access";
import {
  VisibilityControls,
  VisibilityStatus,
} from "../../components/Visibility";
import { windowLabel, statusOf } from "../../../../../packages/shared/access";
import React from "react";
import type { Room } from "../../../../../packages/shared";
import { href } from "../../routes/routes";
import { RecordActions, Segments } from "../../components/Controls";
import { FileText, Video, AlignLeft } from "lucide-react";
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
                  <LessonIcon lesson={l} />
                  <span className="lessonCopy">
                    <b>{l.title}</b>
                    <small>{lessonDate(l)}</small>
                    <span className="lessonDescription">{l.body}</span>
                  </span>
                  {l.term && <small className="lessonTerm">{l.term}</small>}
                  <span className={"badge " + statusOf(l)}>
                    {statusOf(l) === "Scheduled" ? "Scheduled" : windowLabel(l)}
                  </span>
                </a>
                <div className="lessonActions">
                  <VisibilityStatus item={l} />
                  <small>{l.done.length} completed</small>
                  <a href={href("Lesson editor", r.id, l.id)}>Edit lesson</a>
                  <RecordActions title={l.title}>
                    <VisibilityControls item={l} noun="lesson" />
                    <button
                      className="link destructive"
                      disabled={busy}
                      onClick={() => remove(l.id, l.title)}
                    >
                      Delete lesson
                    </button>
                  </RecordActions>
                </div>
              </article>
            )),
        )}
    </>
  );
}

function LessonIcon({ lesson }: { lesson: Room["lessons"][number] }) {
  const video = lesson.format === "Video" || !!lesson.videoUrl;
  const file = lesson.format === "File" || !!lesson.file;
  const Icon = video ? Video : file ? FileText : AlignLeft;
  const kind = video
    ? "Video"
    : !file
      ? "Text"
      : /\.docx?$/i.test(lesson.fileName || "")
        ? "Word document"
        : /\.pdf$/i.test(lesson.fileName || "")
          ? "PDF document"
          : "File";
  return (
    <span
      className={"lessonFileIcon " + (kind === "PDF document" ? "pdf" : "word")}
      role="img"
      aria-label={kind}
    >
      <Icon aria-hidden />
    </span>
  );
}
