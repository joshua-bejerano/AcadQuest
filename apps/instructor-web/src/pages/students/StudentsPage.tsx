import {RoleBadge} from "../../components/RoleBadge";
import { Avatar } from "../../components/Avatar";
import { DataTable } from "../../components/DataTable";
import React from "react";
import type { Room } from "../../../../../packages/shared";
import { Segments } from "../../components/Controls";
export function StudentsPage({
  r,
  target,
  status,
  segment,
  match,
  empty,
  btn,
  approve,
}: {
  r: Room;
  target?: string;
  status: string;
  segment: (x: string) => void;
  match: (x: string) => boolean;
  empty: (text: string) => React.ReactNode;
  approve: (ids: string[]) => void;
  btn: (text: string, op: string, id: string) => React.ReactNode;
}) {
  const roster = r.members.filter(
    (m) =>
      match(m.name) &&
      (status === "All" || status === (m.active ? "Enrolled" : "Pending")),
  );
  const [selected, choose] = React.useState<string[]>([]);
  const pending = roster.filter((m) => !m.active).map((m) => m.id);
  const ids = pending.filter((id) => selected.includes(id));
  return (
    <>
      <Segments
        options={["All", "Enrolled", "Pending"]}
        current={status}
        set={segment}
      />
      {roster.length ? (
        <DataTable
          target={(m) => m.id === target}
          headers={["Name", "Class", "Status", "Enrollment"]}
          rows={roster}
          values={(m) => [m.name, r.name, Number(m.active)]}
          toolbar={
            pending.length > 0 && (
              <div className="inline wrap">
                <label className="inline">
                  <input
                    type="checkbox"
                    checked={ids.length === pending.length}
                    onChange={(e) => choose(e.target.checked ? pending : [])}
                  />
                  Select pending
                </label>
                {ids.length > 0 && (
                  <button className="primary" onClick={() => approve(ids)}>
                    Approve selected ({ids.length})
                  </button>
                )}
              </div>
            )
          }
          renderRow={(m) => (
            <tr key={m.id}>
              <th>
                {!m.active && (
                  <input
                    type="checkbox"
                    aria-label={"Select " + m.name}
                    checked={ids.includes(m.id)}
                    onChange={(e) =>
                      choose(
                        e.target.checked
                          ? [...ids, m.id]
                          : ids.filter((id) => id !== m.id),
                      )
                    }
                  />
                )}{" "}
                <Avatar name={m.name} photo={m.photo} /> {m.name} <RoleBadge role="Student"/>
              </th>
              <td>{r.name}</td>
              <td>
                <span className={m.active ? "badge Open" : "badge"}>
                  {m.active ? "Enrolled" : "Pending"}
                </span>
              </td>
              <td>
                {m.active ? (
                  "Approved"
                ) : (
                  <details className="rowMenu" open={m.id === target}>
                    <summary>Review</summary>
                    <div className="inline">
                      {btn("Approve", "approveStudent", m.id)}
                      {btn("Reject", "rejectStudent", m.id)}
                    </div>
                  </details>
                )}
              </td>
            </tr>
          )}
        />
      ) : (
        empty("No students found")
      )}
    </>
  );
}
