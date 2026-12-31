import { answerReview,totalPoints } from "../../../../../packages/shared/identification";
import { DataTable } from "../../components/DataTable";
import React from "react";
import type { Room } from "../../../../../packages/shared";
export function Results({
  room,
  id,
  action,
  mark,
  busy,
}: {
  room: Room;
  mark: (data: object) => void;
  busy: boolean;
  id?: string;
  action: (label: string, op: string, id: string) => React.ReactNode;
}) {
  const q = room.quizzes.find((x) => x.id === id);
  if (!q) return <p>Assessment unavailable</p>;
  const attempts = room.attempts
    .filter((a) => a.quiz === id)
    .sort(
      (a, b) =>
        (b.score ?? -1) - (a.score ?? -1) || (b.tie ?? 0) - (a.tie ?? 0),
    );
  return (
    <>
      <div className="spread">
        <h2>{q.title}</h2>
        <span>{attempts.length} attempts</span>
        {q.final
          ? "Finalized"
          : q.end > Date.now()
            ? action("Close now", "close", q.id)
            : action("Finalize", "finalize", q.id)}
      </div>
      <DataTable
        headers={[
          "Rank",
          "Student",
          "Score",
          "Tie-break",
          "Eligibility",
          "Merits",
          "Answers",
        ]}
        rows={attempts}
        values={(a) => [
          attempts.indexOf(a),
          room.members.find((m) => m.id === a.student)?.name,
          a.score,
          a.tie,
          a.score === undefined
            ? undefined
            : Number(a.score * 100 >= q.pass * totalPoints(q.questions)),
          Number(
            room.ledger.some(
              (e) => e.ref === id && e.student === a.student && e.amount === 1,
            ),
          ),
        ]}
        search={{
          label: "Search attempts",
          describe: (a) => ({
            title:
              room.members.find((m) => m.id === a.student)?.name || "Student",
            detail:
              q.title +
              " · " +
              (a.score === undefined
                ? "In progress"
                : a.score + " / " + totalPoints(q.questions)),
          }),
        }}
        renderRow={(a) => (
          <tr key={a.student}>
            <td>
              {a.score === undefined
                ? "—"
                : 1 +
                  attempts.findIndex(
                    (b) => a.score === b.score && a.tie === b.tie,
                  )}
            </td>
            <th>{room.members.find((m) => m.id === a.student)?.name}</th>
            <td>
              {a.score ?? "In progress"} / {totalPoints(q.questions)}
            </td>
            <td>{a.tie ?? "—"}</td>
            <td>
              {a.score === undefined
                ? "Pending"
                : a.score * 100 >= q.pass * totalPoints(q.questions)
                  ? "Eligible"
                  : "Below threshold"}
            </td>
            <td>
              {room.ledger.some(
                (e) =>
                  e.ref === id && e.student === a.student && e.amount === 1,
              )
                ? "+1"
                : "—"}
            </td>
            <td>
              {a.score !== undefined && (
                <details>
                  <summary>Review</summary>
                  {a.order.map((i) => {
                    const x = answerReview(q.questions[i], a, i);
                    return (
                      <div key={i} className="answerReview">
                        <strong>{x.prompt}</strong>
                        <p>
                          {x.response || "Unanswered"} ·{" "}
                          {x.correct ? "Correct" : x.earned>0 ? "Partial credit" : "Incorrect"}
                        </p>
                        <small>Accepted · {x.expected}</small><small>{x.earned} / {x.points} {x.feedback}</small>
                        {!q.final && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              mark({
                                id: q.id,
                                student: a.student,
                                question: i,
                                version: a.version,
                                correct: !x.correct,
                              })
                            }
                          >
                            Mark {x.correct ? "incorrect" : "correct"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </details>
              )}
            </td>
          </tr>
        )}
      />
    </>
  );
}
