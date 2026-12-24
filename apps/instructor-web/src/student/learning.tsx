import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { Room } from "../../../../packages/shared";
import {
  displayTime,
  statusOf,
  windowLabel,
} from "../../../../packages/shared/access";
import {
  studentTasks,
  type StudentTask,
} from "../../../../packages/shared/student";
import { sectionLabel } from "../../../../packages/shared/design";
import { href } from "../routes/routes";
import { Art, SubjectCover } from "../components/Art";
import { Segments } from "../components/Controls";

export type Actions = {
  busy: boolean;
  run: (work: () => Promise<unknown>, message?: string) => Promise<void>;
};
export const alertsUrl = "/student/dashboard?view=alerts";
export const joinUrl = "/classes?view=join";
export function destination(section: string, room: string, id: string) {
  if (section === "Classes") return href("Classroom", room);
  if (section === "Lessons") return href("Lesson viewer", room, id);
  return href(section, room) + "&item=" + encodeURIComponent(id);
}
export function Row({
  url,
  title,
  detail,
  value,
}: {
  url: string;
  title: string;
  detail?: string;
  value?: ReactNode;
}) {
  return (
    <a className="studyRow" href={url}>
      <span>
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </span>
      {value && <b>{value}</b>}
      <ChevronRight size={18} />
    </a>
  );
}
export function Classes({ rooms, limit }: { rooms: Room[]; limit?: number }) {
  const [filter, set] = useState("All");
  const list = rooms
    .filter(
      (r) =>
        filter === "All" || r.members[0]?.active === (filter === "Enrolled"),
    )
    .slice(0, limit);
  return (
    <>
      {!limit && (
        <div className="spread">
          <Segments
            options={["All", "Enrolled", "Pending"]}
            current={filter}
            set={set}
          />
          <a className="primary" href={joinUrl}>
            Join a class
          </a>
        </div>
      )}
      {list.length ? (
        <div className="listings">
          {list.map((room) => {
            const active = room.members[0]?.active;
            const card = (
              <>
                <div className="frame">
                  <SubjectCover name={room.name} />
                </div>
                <strong>{room.name}</strong>
                <small>
                  {active
                    ? [
                        room.instructor,
                        sectionLabel(room.section),
                        room.semester,
                        room.year,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Enrolled"
                    : "Pending instructor approval"}
                </small>
              </>
            );
            return (
              <article key={room.id}>
                {active ? (
                  <a className="classLink" href={href("Classroom", room.id)}>
                    {card}
                  </a>
                ) : (
                  <div className="classLink">{card}</div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <p>
          {rooms.length
            ? "No matching classes."
            : "Use your instructor’s invitation code to join a class."}
        </p>
      )}
    </>
  );
}
export function Classroom({
  room,
  leaderboard,
}: {
  room: Room;
  leaderboard: boolean;
}) {
  const done = room.lessons.filter((l) => l.done.length).length;
  if (leaderboard)
    return (
      <section className="studyCard">
        <h2>Merit leaderboard</h2>
        {room.leaderboard?.map((entry, i) => (
          <div className="spread studyRank" data-self={entry.self} key={i}>
            <strong>
              {i + 1}. {entry.name}
            </strong>
            <b>{entry.earned} pts</b>
          </div>
        ))}
      </section>
    );
  return (
    <>
      <div className="studyCard">
        <p>
          {[
            room.instructor,
            sectionLabel(room.section),
            room.semester,
            room.year,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {!!room.lessons.length && (
          <label>
            {done} of {room.lessons.length} lessons completed
            <progress value={done} max={room.lessons.length} />
          </label>
        )}
      </div>
      <div className="studyGrid">
        {(
          [
            "Lessons",
            "Assessments",
            "Activities",
            "Students",
            "Grades",
            "Rewards",
          ] as const
        ).map((name) => (
          <a
            className="studyTile"
            key={name}
            href={
              name === "Students"
                ? href("Classroom", room.id) + "?view=leaderboard"
                : href(name, room.id) +
                  (name === "Assessments" ? "&view=tests" : "")
            }
          >
            <Art name={name} />
            {name === "Students" ? "Merit leaderboard" : name}
            <ChevronRight size={18} />
          </a>
        ))}
      </div>
    </>
  );
}
function TaskRows({ tasks }: { tasks: StudentTask[] }) {
  return tasks.length ? (
    tasks.map((x) => (
      <Row
        key={x.room.id + x.id}
        url={destination(
          x.kind === "Quiz" ? "Assessments" : "Activities",
          x.room.id,
          x.id,
        )}
        title={x.title}
        detail={[x.room.name, x.category, x.due && displayTime(x.due)]
          .filter(Boolean)
          .join(" · ")}
        value={x.state === "Upcoming" ? x.access : x.state}
      />
    ))
  ) : (
    <p>You’re caught up. New assignments will appear here.</p>
  );
}
export function Tasks({
  rooms,
  now,
  category,
}: {
  rooms: Room[];
  now: number;
  category?: string;
}) {
  const [filter, set] = useState("All");
  const testsOnly = category === "Assessments";
  const { jobs, groupFor } = studentTasks(
    rooms,
    now,
    testsOnly ? undefined : category,
  );
  const list = jobs.filter(
    (x) =>
      (!testsOnly || x.kind === "Quiz") &&
      (filter === "All" || x.state === filter),
  );
  return (
    <>
      <Segments
        options={["All", "Upcoming", "In progress", "Overdue", "Completed"]}
        current={filter}
        set={set}
      />
      {!list.length && <p>No matching tasks.</p>}
      {[
        "Today",
        "This Week",
        "Upcoming",
        "In progress",
        "Overdue",
        "Completed",
      ].map((label) => {
        const rows = list
          .filter((x) => groupFor(x) === label)
          .sort((a, b) => (a.due || Infinity) - (b.due || Infinity));
        return (
          rows.length > 0 && (
            <section className="studyCard" key={label}>
              <h2>{label}</h2>
              <TaskRows tasks={rows} />
            </section>
          )
        );
      })}
    </>
  );
}
type Lesson = { room: Room; lesson: Room["lessons"][number] };
function LessonRows({
  rows,
  now,
  empty = "No lessons here yet.",
}: {
  rows: Lesson[];
  now: number;
  empty?: string;
}) {
  return rows.length ? (
    rows.map(({ room, lesson: l }) => (
      <Row
        key={room.id + l.id}
        title={l.title}
        detail={[room.name, l.term, l.body?.slice(0, 140)]
          .filter(Boolean)
          .join(" · ")}
        value={l.done.length ? "Completed" : windowLabel(l, now)}
        url={destination("Lessons", room.id, l.id)}
      />
    ))
  ) : (
    <p>{empty}</p>
  );
}
export function Lessons({ rooms, now }: { rooms: Room[]; now: number }) {
  const [filter, set] = useState("All");
  const rows = rooms.flatMap((room) =>
    room.lessons
      .filter(
        (l) => filter === "All" || !!l.done.length === (filter === "Completed"),
      )
      .map((lesson) => ({ room, lesson })),
  );
  return (
    <>
      <Segments
        options={["All", "Incomplete", "Completed"]}
        current={filter}
        set={set}
      />
      <section className="studyCard">
        <LessonRows rows={rows} now={now} />
      </section>
    </>
  );
}
export function overview(active: Room[], now: number) {
  const { jobs, upcoming } = studentTasks(active, now);
  const pending = [
    ...jobs.filter((x) => x.state === "In progress"),
    ...upcoming,
  ];
  const lessons = active.flatMap((room) =>
    room.lessons
      .filter((l) => !l.done.length && statusOf(l, now) === "Available")
      .map((lesson) => ({ lesson, room })),
  );
  const vouchers = active.flatMap((room) =>
    room.claims
      .filter((x) => x.status === "approved")
      .map((claim) => ({ room, claim })),
  );
  return {
    pending,
    lessons,
    vouchers,
    count: pending.length + lessons.length + vouchers.length,
  };
}
export function Home({
  rooms,
  now,
  alerts,
  summary,
}: {
  rooms: Room[];
  now: number;
  alerts: boolean;
  summary: ReturnType<typeof overview>;
}) {
  const { pending, lessons, vouchers } = summary;
  if (!alerts && !rooms.some((room) => room.members[0]?.active))
    return (
      <section className="studyCard">
        <h2>
          {rooms.length
            ? "Waiting for instructor approval"
            : "Join your first class"}
        </h2>
        <p>
          {rooms.length
            ? "Your lessons and tasks will appear here once your request is approved."
            : "Use a classroom invite code or QR code from your instructor to get started."}
        </p>
        <div className="inline wrap">
          <a className="primary" href={joinUrl}>
            Join a class
          </a>
          {!!rooms.length && <a href="/classes">View requests</a>}
        </div>
      </section>
    );
  return (
    <>
      {!alerts && (
        <div className="studyGrid studyShortcuts">
          {(
            [
              "Classes",
              "Lessons",
              "Assessments",
              "Activities",
              "Grades",
              "Rewards",
            ] as const
          ).map((name) => (
            <a className="studyTile" key={name} href={href(name)}>
              <Art name={name} />
              {name === "Assessments" ? "All tasks" : name}
              <ChevronRight size={18} />
            </a>
          ))}
        </div>
      )}
      <div className="studyColumns">
        <section className="studyCard">
          <div className="spread">
            <h2>Pending tasks</h2>
            <a href="/assessments">All tasks</a>
          </div>
          <TaskRows tasks={alerts ? pending : pending.slice(0, 5)} />
        </section>
        <section className="studyCard">
          <div className="spread">
            <h2>{alerts ? "Lessons to complete" : "Continue learning"}</h2>
            <a href="/lessons">All lessons</a>
          </div>
          <LessonRows
            empty="You have no unfinished lessons available."
            rows={alerts ? lessons : lessons.slice(0, 3)}
            now={now}
          />
        </section>
      </div>
      {alerts ? (
        <section className="studyCard">
          <h2>Approved rewards</h2>
          {vouchers.length ? (
            vouchers.map(({ room, claim }) => (
              <Row
                key={claim.id}
                title={claim.title}
                detail={room.name}
                url={
                  href("Rewards", room.id) + "&view=Vouchers&claim=" + claim.id
                }
              />
            ))
          ) : (
            <p>No approved rewards yet.</p>
          )}
        </section>
      ) : (
        <section className="studyStack">
          <div className="spread">
            <h2>My classes</h2>
            <a className="primary" href={joinUrl}>
              Join a class
            </a>
          </div>
          <Classes rooms={rooms} limit={4} />
        </section>
      )}
    </>
  );
}
export function Grades({ rooms }: { rooms: Room[] }) {
  return (
    <div className="studyColumns">
      {rooms.map((room) => {
        const tests = room.attempts.filter((a) => a.score !== undefined);
        const work = room.tasks.filter((t) => t.work.length);
        return (
          <section className="studyCard" key={room.id}>
            <h2>
              <a href={href("Grades", room.id)}>{room.name}</a>
            </h2>
            <small>
              {tests.length +
                work.filter((t) => t.work[0].grade !== undefined).length}{" "}
              graded
            </small>
            {tests.map((a) => (
              <Row
                key={a.quiz}
                title={
                  room.quizzes.find((q) => q.id === a.quiz)?.title ||
                  "Assessment"
                }
                value={a.score + " / " + a.order.length}
                url={destination("Assessments", room.id, a.quiz)}
              />
            ))}
            {work.map((t) => (
              <Row
                key={t.id}
                title={t.title}
                value={
                  t.work[0].grade === undefined
                    ? "Awaiting review"
                    : t.work[0].grade + " / 100"
                }
                url={destination("Activities", room.id, t.id)}
              />
            ))}
            {!tests.length && !work.length && (
              <p>Submitted work and assessment results will appear here.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
