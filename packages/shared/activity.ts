import type { Room } from "./index";
import type { Post } from "./postTypes";
import { academicZone, displayTime, windowLabel, lessonLabel } from "./access.ts";

export type Section = "Lessons" | "Activities" | "Assessments";
export type ActivityRef = { id: string; time: number; section?: Section };

// Merge before slicing so a page boundary can fall between any two kinds.
export function activityPage(
  materials: ActivityRef[],
  posts: ActivityRef[],
  offset: number,
  limit: number,
) {
  const ordered = [...materials, ...posts].sort(
    (a, b) => b.time - a.time || a.id.localeCompare(b.id),
  );
  return {
    entries: ordered.slice(offset, offset + limit),
    more: ordered.length > offset + limit,
  };
}

export function activityRows(
  room: Room,
  feed: { entries: ActivityRef[]; posts: Post[]; manage: boolean },
) {
  const now = Date.now();
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: academicZone,
    dateStyle: "long",
  });
  let previous = "";
  return feed.entries.map(({ section, id, time }) => {
    const day = time ? date.format(time) : "Earlier · date unavailable";
    const heading = day === previous ? "" : day;
    previous = day;
    const post = !section ? feed.posts.find((p) => p.id === id) : undefined;
    const lesson =
      section === "Lessons" && room.lessons.find((x) => x.id === id);
    const task =
      section === "Activities" && room.tasks.find((x) => x.id === id);
    const quiz =
      section === "Assessments" && room.quizzes.find((x) => x.id === id);
    const item = lesson || task || quiz;
    const type = lesson
      ? "Lesson"
      : task
        ? "Assignment"
        : quiz
          ? quiz.type || "Assessment"
          : "Class activity";
    let status = "";
    let deadline = "";
    if (lesson)
      status = feed.manage
        ? lesson.done.length + " completed"
        : lesson.done.length
          ? "Completed"
          : "";
    if (task) {
      const work = task.work[0];
      status = feed.manage
        ? task.work.length + " submissions"
        : work?.grade != null
          ? "Graded · " + work.grade + "/100"
          : work
            ? "Submitted"
            : task.due && task.due <= now
              ? "Overdue"
              : "Not submitted";
    }
    if (quiz) {
      const attempts = room.attempts.filter((x) => x.quiz === id);
      const attempt = attempts[0];
      if (!feed.manage && attempt && attempt.score == null)
        deadline = "Due " + displayTime(attempt.until);
      status = feed.manage
        ? attempts.length + " attempts"
        : attempt?.score != null
          ? "Submitted"
          : (attempt?.until ?? quiz.end) <= now
            ? "Overdue"
            : attempt
              ? "In progress"
              : "";
    }
    const detail = item
      ? [
          status,
          lesson ? lessonLabel(lesson, now) : windowLabel(item, now),
          deadline,
          task &&
            task.due &&
            task.due !== task.end &&
            "Due " + displayTime(task.due),
        ]
          .filter(Boolean)
          .join(" · ")
      : "";
    return {
      heading,
      id,
      section,
      post,
      type,
      title: item ? item.title : "",
      detail,
    };
  });
}
