import { wallet, type Room } from "../../../../packages/shared";
import { displayTime } from "../../../../packages/shared/access";
import {confirmTask} from "../../../../packages/shared/processing";
import {Media,Tile} from "../components/Discovery";
import {DataTable} from "../components/DataTable";
import { api } from "../services/api";
import { href } from "../routes/routes";
import { destination, type Actions } from "./learning";

export function Rewards({
  room,
  run,
  busy,
  item,
  view,
  claim,
}: Actions & { room: Room; item: string; view: string; claim: string | null }) {
  const balance = wallet(room, room.members[0].id);
  const reward = room.rewards.find((x) => x.id === item);
  const base = href("Rewards", room.id);
  const current = ["History", "Vouchers"].includes(view) ? view : "Rewards";
  const claims = room.claims
    .filter((x) => current === "History" || x.status === "approved")
    .sort((a, b) => Number(b.id === claim) - Number(a.id === claim));
  return (
    <div className="studyAttempt">
      <section className="studyCard">
        <div className="studyLinks">
          {["Rewards", "Vouchers", "History"].map((name) => (
            <a
              key={name}
              href={base + "&view=" + name}
              aria-current={!item && current === name ? "page" : undefined}
            >
              {name}
            </a>
          ))}
        </div>
        {item ? (
          reward ? (
            <>
              <Media kind="Rewards" name={reward.title} product={reward.file}/>
              <h2>{reward.title}</h2>

              <p>
                Points are held until your instructor approves or rejects the
                request.
              </p>
            </>
          ) : (
            <p>Reward no longer available.</p>
          )
        ) : current === "Rewards" ? (
          room.rewards.length ? (
            <div className="listings">{room.rewards.map(x=><Tile key={x.id} kind="Rewards" name={x.title} product={x.file} url={destination("Rewards",room.id,x.id)} detail={x.cost+" merits"} badge={balance.available>=x.cost?"Eligible":"Earn "+(x.cost-balance.available)+" more"}/>)}</div>
          ) : (
            <p>No rewards available yet.</p>
          )
        ) : claims.length ? (
          <DataTable headers={["Reward","Points","Status"]} rows={claims} values={x=>[x.title,x.cost,x.status]} renderRow={x=><tr key={x.id} data-self={claim===x.id}><th>{x.title}</th><td>{x.cost}</td><td><div className="stack"><strong>{x.status}</strong>
              {x.voucher && <b>{x.voucher}</b>}
              {x.expires > 0 && <p>Expires {displayTime(x.expires)}</p>}
              {x.record && <p>{x.record}</p>}
              {x.status === "pending" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(
                      () =>
                        api.call("rooms/" + room.id + "/cancel", { id: x.id }),
                      "Request cancelled",
                    )
                  }
                >
                  Cancel request
                </button>
              )}
            </div></td></tr>}/>
        ) : (
          <p>
            {current === "History"
              ? "No reward history yet."
              : "No active vouchers."}
          </p>
        )}
      </section>
      <aside className="studyCard">
        <h2>My merit points</h2>
        <strong className="studyBalance">{balance.available} available</strong>
        <p>
          {balance.reserved} reserved · {balance.earned} earned ·{" "}
          {balance.spent} spent
        </p>
 {reward&&<div className="checkout"><strong>{reward.cost} merit points</strong>              <button
                className="primary"
                disabled={busy || balance.available < reward.cost}
                onClick={async () => {
                  if (
                    await confirmTask("request",
                      "Request reward?",
                      "Request",
                      reward.title + " · " + reward.cost + " merit points",
                    )
                  )
                    await run(async () => {
                      await api.call("rooms/" + room.id + "/request", {
                        id: item,
                      });
                      location.replace(base + "&view=History");
                    });
                }}
              >
                {balance.available < reward.cost
                  ? "Insufficient points"
                  : "Request reward"}
              </button>
</div>}
        <h3>Merit transactions</h3>
        {!room.ledger.length && <p>Earn points by completing assessments.</p>}
        {!!room.ledger.length&&<DataTable headers={["Date","Points"]} rows={room.ledger.slice().reverse()} values={x=>[x.time,x.amount]} renderRow={(x,i)=><tr key={i}><td>{displayTime(x.time)}</td><td>{x.amount} pts {x.reserved!==0&&" · "+x.reserved+" reserved"}</td></tr>}/>}
      </aside>
    </div>
  );
}
