import { sectionLabel } from "../../../../../packages/shared/design";
import { DataTable } from "../../components/DataTable";
import { useState } from "react";
import { SubjectCover } from "../../components/Art";
import { param } from "../../routes/routes";
import { Segments } from "../../components/Controls";
import { Invitation } from "./Invitation";
import type { Room } from "../../../../../packages/shared";
import { ChevronRight } from "lucide-react";

export function ClassTable({
  rooms,
  open,
  remove,
}: {
  rooms: Room[];
  open: (id: string) => void;
  remove: (id: string) => void;
}) {
  const params = new URLSearchParams(location.search);
  const [view, setView] = useState(
    params.get("view") === "List" ? "List" : "Grid",
  );
  const [filter, set] = useState(params.get("roster") || "All classes");
  const list = rooms.filter(
    (r) => filter === "All classes" || r.members.some((m) => !m.active),
  );
  return (
    <>
      <div className="spread">
        <Segments
          options={["All classes", "Pending requests"]}
          current={filter}
          set={(x) => {
            set(x);
            param("roster", x);
          }}
        />
        <Segments
          options={["Grid", "List"]}
          current={view}
          set={(x) => {
            setView(x);
            param("view", x);
          }}
        />
      </div>
      {!list.length ? (
        <div className="empty">No matching classes</div>
      ) : view === "Grid" ? (
        <div className="listings">
          {list.map((r) => (
            <article key={r.id}>
              <button className="classLink" onClick={() => open(r.id)}>
                <div className="frame">
                  <SubjectCover name={r.name} />
                </div>
                <strong>{r.name}</strong>
                <small>
                  {[
                    r.year,
                    r.section,
                    r.semester,
                    r.members.filter((m) => m.active).length + " students",
                    r.lessons.length + " lessons",
                    r.quizzes.length + " assessments",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </button>
              <Invitation room={r} />
              <button
                className="link destructive"
                aria-label={"Delete " + r.name}
                onClick={() => remove(r.id)}
              >
                Delete class
              </button>
            </article>
          ))}
        </div>
      ) : (
        <DataTable
          headers={["Class name", "Students", "Lessons", "Assessments"]}
          rows={list}
          values={(r) => [
            r.name,
            r.members.filter((m) => m.active).length,
            r.lessons.length,
            r.quizzes.length,
          ]}
          renderRow={(r) => (
            <tr key={r.id}>
              <th>
                <button className="classLink" onClick={() => open(r.id)}>
                  <SubjectCover name={r.name} />
                  {r.name}
                </button>
                <Invitation room={r} />
                <button
                  className="link destructive"
                  aria-label={"Delete " + r.name}
                  onClick={() => remove(r.id)}
                >
                  Delete class
                </button>
              </th>
              <td>{r.members.filter((m) => m.active).length}</td>
              <td>{r.lessons.length}</td>
              <td>{r.quizzes.length}</td>
            </tr>
          )}
        />
      )}
    </>
  );
}
export function Classroom({
  instructor,
  room: r,
  go,
  create,
  regenerate,
  remove,
}: {
  instructor: string;
  room: Room;
  go: (x: string) => void;
  create: (x: string) => void;
  regenerate: () => Promise<unknown>;
  remove: () => void;
}) {
  const sections = [
    ["Lessons", r.lessons.length],
    ["Assessments", r.quizzes.length],
    ["Activities", r.tasks.length],
    ["Grades", r.attempts.length],
    ["Rewards", r.rewards.length],
    ["Attendance", (r.attendance || []).length],
  ] as const;
  const metrics = [
    ["Enrolled students", r.members.filter((m) => m.active).length],
    ["Pending requests", r.members.filter((m) => !m.active).length],
    ["Published lessons", r.lessons.length],
    ["Activities", r.tasks.length],
  ] as const;
  return (
    <>
      <div className="detailHero">
        <SubjectCover name={r.name} />
        <section className="inviteBox classroomMeta">
          <div>
            <small>Instructor</small>
            <strong>{instructor}</strong>
          </div>
          <p>
            {[sectionLabel(r.section), r.semester, r.year]
              .filter(Boolean)
              .join(" · ") || "Classroom"}
          </p>
          <Invitation room={r} regenerate={regenerate} />
          <small>Share invitation details securely with your students.</small>
          <button className="link destructive" onClick={remove}>
            Delete classroom
          </button>
        </section>
      </div>
      <nav className="classroomNav" aria-label="Classroom sections">
        {sections.map(([label, count]) => (
          <button
            className="classroomNavItem"
            key={label}
            onClick={() => go(label)}
          >
            <span>{label}</span>
            <small>{count}</small>
          </button>
        ))}
      </nav>
      <div className="duo">
        <section className="panel">
          <h2>Class overview</h2>
          <div className="classroomMetrics">
            {metrics.map(([label, count]) => (
              <div className="classroomMetric" key={label}>
                <small>{label}</small>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
          <p className="classroomHint">
            Enrollment requests stay pending until you approve them.
          </p>
        </section>
        <section className="panel classroomQuickActions">
          <h2>Quick actions</h2>
          {[
            ["New lesson", "Add lesson"],
            ["Create assessment", "Create assessment"],
            ["New activity", "Assign activity"],
          ].map(([action, label]) => (
            <button
              className="line"
              key={action}
              onClick={() => create(action)}
            >
              <span>{label}</span>
              <ChevronRight aria-hidden />
            </button>
          ))}
          <button className="line" onClick={() => go("Students")}>
            Manage students
            <ChevronRight aria-hidden />
          </button>
          <button className="line" onClick={() => go("Attendance")}>
            Record attendance
            <ChevronRight aria-hidden />
          </button>
        </section>
      </div>
    </>
  );
}
