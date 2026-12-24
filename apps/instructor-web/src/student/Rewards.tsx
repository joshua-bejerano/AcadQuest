import { wallet, type Room } from "../../../../packages/shared";
import { displayTime } from "../../../../packages/shared/access";
import { confirmAction } from "../components/Controls";
import { Art } from "../components/Art";
import { api } from "../services/api";
import { href } from "../routes/routes";
import { destination, Row, type Actions } from "./learning";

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
              <Art name="Rewards" />
              <h2>{reward.title}</h2>
              <strong>{reward.cost} merit points</strong>
              <p>
                Points are held until your instructor approves or rejects the
                request.
              </p>
              <button
                className="primary"
                disabled={busy || balance.available < reward.cost}
                onClick={async () => {
                  if (
                    await confirmAction(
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
            </>
          ) : (
            <p>Reward no longer available.</p>
          )
        ) : current === "Rewards" ? (
          room.rewards.length ? (
            room.rewards.map((x) => (
              <Row
                key={x.id}
                url={destination("Rewards", room.id, x.id)}
                title={x.title}
                detail={x.cost + " merits"}
                value={
                  balance.available >= x.cost
                    ? "Eligible"
                    : "Earn " + (x.cost - balance.available) + " more"
                }
              />
            ))
          ) : (
            <p>No rewards available yet.</p>
          )
        ) : claims.length ? (
          claims.map((x) => (
            <article
              key={x.id}
              className="studyStack studyRank"
              data-self={claim === x.id}
            >
              <strong>
                {x.title} · {x.status}
              </strong>
              <small>{x.cost} merits</small>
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
            </article>
          ))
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
        <h3>Merit transactions</h3>
        {!room.ledger.length && <p>Earn points by completing assessments.</p>}
        {room.ledger
          .slice()
          .reverse()
          .map((x, i) => (
            <div className="studyRank" key={i}>
              <strong>
                {x.amount} pts{" "}
                {x.reserved !== 0 && " · " + x.reserved + " reserved"}
              </strong>
              <small>{displayTime(x.time)}</small>
            </div>
          ))}
      </aside>
    </div>
  );
}
