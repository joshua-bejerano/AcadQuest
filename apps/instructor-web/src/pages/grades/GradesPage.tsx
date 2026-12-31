import {totalPoints} from "../../../../../packages/shared/identification.ts";
import { DataTable } from "../../components/DataTable";
import React from "react";
import type { Room } from "../../../../../packages/shared";
export function GradesPage({
  r,
  target,
  members,
  match,
  empty,
}: {
  r: Room;
  target?: string;
  members: Room["members"];
  match: (x: string) => boolean;
  empty: (text: string) => React.ReactNode;
}) {
  const tasks = r.tasks.filter((t) => !t.draft);
  return (
    <DataTable
      target={(m) => m.id === target}
      headers={["Student", ...[...r.quizzes, ...tasks].map((x) => x.title)]}
      rows={members.filter((m) => match(m.name))}
      values={(m) => [
        m.name,
        ...r.quizzes.map(
          (q) =>
            r.attempts.find((a) => a.quiz === q.id && a.student === m.id)
              ?.score,
        ),
        ...tasks.map((t) => t.work.find((w) => w.student === m.id)?.grade),
      ]}
      empty={empty(
        members.length ? "No matching students" : "No enrolled students",
      )}
      renderRow={(m) => (
        <tr key={m.id}>
          <th>{m.name}</th>
          {r.quizzes.map((q) => (
            <td key={q.id}>
              {r.attempts.find((a) => a.quiz === q.id && a.student === m.id)
                ?.score ?? "—"}{" "}
              / {totalPoints(q.questions)}
            </td>
          ))}
          {tasks.map((t) => (
            <td key={t.id}>
              {t.work.find((w) => w.student === m.id)?.grade ?? "—"} / 100
            </td>
          ))}
        </tr>
      )}
    />
  );
}
