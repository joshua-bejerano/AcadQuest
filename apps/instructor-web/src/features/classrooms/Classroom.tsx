import { sectionLabel } from "../../../../../packages/shared/design";
import { DataTable } from "../../components/DataTable";
import { useState } from "react";
import { SubjectCover } from "../../components/Art";
import { ClassFeed } from "../../components/ClassPosts";
import { href, param, recordHref } from "../../routes/routes";
import { RecordActions, Segments } from "../../components/Controls";
import { Invitation } from "./Invitation";
import type { Room } from "../../../../../packages/shared";
import { Clay, quantity } from "../../components/Discovery";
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
  const tools = (r: Room) => (
    <div className="rowLinks">
      <Invitation room={r} />
      <RecordActions title={r.name}>
        {["Lessons", "Assessments", "Students", "Grades"].map((tab) => (
          <a key={tab} href={href(tab, r.id)}>
            {tab}
          </a>
        ))}
        <button
          type="button"
          className="link destructive"
          onClick={() => remove(r.id)}
        >
          Delete class
        </button>
      </RecordActions>
    </div>
  );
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
                    quantity(
                      r.members.filter((m) => m.active).length,
                      "student",
                    ),
                    quantity(r.lessons.length, "lesson"),
                    quantity(r.quizzes.length, "assessment"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </button>
              {tools(r)}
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
                {tools(r)}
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
  creating,
  closeCreate,
  room: r,
  create,
  regenerate,
  remove,
}: {
  instructor: string;
  creating: boolean;
  closeCreate: () => void;
  room: Room;
  create: (x: string) => void;
  regenerate: () => Promise<unknown>;
  remove: () => void;
}) {
  return (
    <>
      <div className="detailHero">
        <SubjectCover name={r.name} />
        <section className="summaryPanel classroomMeta">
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
          <details>
            <summary>Classroom options</summary>
            <button className="destructive" onClick={remove}>
              Delete classroom
            </button>
          </details>
        </section>
      </div>
      <ClassFeed
        key={r.id}
        room={r}
        creating={creating}
        closeCreate={closeCreate}
        link={(section, id) => recordHref({ section, id, room: r.id })}
      />
      <section className="panel classroomQuickActions">
        <h2>Quick actions</h2>
        <a className="line" href={href("Students", r.id) + "&filter=Enrolled"}>
          <Clay name="Students" /><span>View enrolled students</span><ChevronRight aria-hidden />
        </a>
        {[
          ["New lesson", "Add lesson"],
          ["Create assessment", "Create assessment"],
          ["New activity", "Assign activity"],
        ].map(([action, label]) => (
          <button className="line" key={action} onClick={() => create(action)}>
            <Clay name={label} />
            <span>{label}</span>
            <ChevronRight aria-hidden />
          </button>
        ))}
      </section>
    </>
  );
}
