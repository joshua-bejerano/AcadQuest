import { displayTime } from "../../../../../packages/shared/access";
import { DataTable } from "../../components/DataTable";
import React from "react";
import type { Room } from "../../../../../packages/shared";
import { Media } from "../../components/Discovery";
import { Segments } from "../../components/Controls";
export function RewardsPage({
  r,
  target,
  tab,
  navigate,
  name,
  match,
  list,
  btn,
  form,
  action,
}: {
  r: Room;
  target?: string;
  tab: string;
  navigate: (x: string) => void;
  name: (id: string) => string | undefined;
  match: (x: string) => boolean;
  list: (items: React.ReactNode[], text?: string) => React.ReactNode;
  btn: (text: string, op: string, id: string) => React.ReactNode;
  form: import("../../components/ActionForm").RecordForm;
  action: (op: string, data: object) => Promise<unknown>;
}) {
  return (
    <>
      <Segments
        options={["Rewards", "Requests and vouchers"]}
        current={tab === "Rewards" ? "Rewards" : "Requests and vouchers"}
        set={(x) => navigate(x === "Rewards" ? x : "Redemption requests")}
      />
      {tab === "Redemption requests" ? (
        list(
          r.claims
            .filter((c) => match(c.title))
            .map((c) => (
              <details
                key={c.id}
                open={c.id === target}
                data-target={c.id === target || undefined}
              >
                <summary>
                  {c.title} · {name(c.student)}
                  <small>{c.status}</small>
                </summary>
                {c.status === "pending" && (
                  <div className="inline">
                    {btn("Approve", "approve", c.id)}
                    {btn("Reject", "reject", c.id)}
                  </div>
                )}
                {c.status === "approved" &&
                  form("Apply privilege", ["voucher", "record"], (d) =>
                    action("consume", { ...d, id: c.id }),
                  )}
                {c.record}
              </details>
            )),
          "No requests",
        )
      ) : (
        <div className="listings">
          {r.rewards
            .filter((x) => match(x.title))
            .map((x) => (
              <article key={x.id} data-target={x.id === target || undefined}>
                <div className="rewardPhoto">
                  <Media kind="Rewards" name={x.title} product={x.file}/>
                </div>
                <h3>{x.title}</h3>
                <small>{x.cost} merit points</small>
                {form(
                  "Edit reward",
                  ["title", "cost","file"],
                  (d,wrap) => action("updateReward", wrap({ ...d, id: x.id })),
                  { title: x.title, cost: String(x.cost),file:x.fileName||"" },
                )}
              </article>
            ))}
          {!r.rewards.some((x) => match(x.title)) && <p>No matching rewards</p>}
        </div>
      )}
      {tab === "Redemption requests" && (
        <>
          <h2>Merit transactions</h2>
          <DataTable
            search={{
              label: "Search transactions",
              describe: (x) => ({
                title: name(x.student) || "Student",
                detail:
                  displayTime(x.time) +
                  " · " +
                  x.amount +
                  " points · " +
                  x.reserved +
                  " reserved",
              }),
            }}
            headers={["Date", "Student", "Points", "Reserved"]}
            rows={r.ledger
              .slice()
              .reverse()
              .filter((x) => match(name(x.student) || ""))}
            values={(x) => [x.time, name(x.student), x.amount, x.reserved]}
            renderRow={(x, i) => (
              <tr key={i}>
                <td>{displayTime(x.time)}</td>
                <td>{name(x.student)}</td>
                <td>{x.amount}</td>
                <td>{x.reserved}</td>
              </tr>
            )}
          />
        </>
      )}
    </>
  );
}
