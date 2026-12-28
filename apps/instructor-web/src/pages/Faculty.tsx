import { useState } from "react";
import { laurel } from "../../../../packages/shared/laurel";
import {
  criteria,
  symbols,
  useReviews,
  useStaff,
  type Review,
  type SummaryListener,
} from "../../../../packages/shared/ratings";
import { api } from "../services/api";
import { Avatar } from "../components/Avatar";
import { Clay } from "../components/Discovery";
import { Dialog, confirmAction } from "../components/Controls";
import { Select } from "../components/Fields";
export function Faculty() {
  const [open, toggle] = useState(false);
  return (
    <>
      <button className="chip" onClick={() => toggle(true)}>
        Manage instructors
      </button>
      {open && (
        <Dialog title="Instructors" close={() => toggle(false)}>
          <Roster />
        </Dialog>
      )}
    </>
  );
}
function Roster() {
  const { data, error, busy, save } = useStaff(api);
  return (
    <div className="stack">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (
            await save({
              action: "invite",
              ...Object.fromEntries(new FormData(form)),
            })
          )
            form.reset();
        }}
      >
        <label>
          Full name
          <input name="name" required maxLength={100} />
        </label>
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <button className="primary" disabled={busy}>
          Invite instructor
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {data?.teachers.map((t) => (
        <div className="spread" key={t.id}>
          <div>
            <strong>{t.name}</strong>
            <small>
              {t.email} ·{" "}
              {t.suspended
                ? "Suspended"
                : t.emailVerified === false
                  ? "Invited"
                  : "Active"}
            </small>
          </div>
          {!t.admin && (
            <button
              disabled={busy}
              onClick={async () => {
                const label = t.suspended ? "Restore" : "Suspend";
                if (await confirmAction(label + " " + t.name + "?", label))
                  await save({ action: label.toLowerCase(), id: t.id });
              }}
            >
              {t.suspended ? "Restore" : "Suspend"}
            </button>
          )}
        </div>
      ))}
      <h3>Class instructors</h3>
      {data?.classes.map((r) => (
        <label key={r.id}>
          {r.name}
          <Select
            disabled={busy}
            value={r.owner}
            onChange={async (e) => {
              const id = e.target.value;
              if (
                id !== r.owner &&
                (await confirmAction(
                  "Transfer " + r.name + "?",
                  "Transfer",
                  "The previous instructor will lose access to this class.",
                ))
              )
                await save({
                  action: "assign",
                  id,
                  room: r.id,
                  owner: r.owner,
                });
            }}
          >
            {data.teachers
              .filter((t) => !t.suspended && t.emailVerified !== false)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.email}
                </option>
              ))}
          </Select>
        </label>
      ))}
    </div>
  );
}
function Comment({ item }: { item: Review }) {
  const [more, set] = useState(false);
  return (
    <article>
      <div className="inline">
        <Avatar {...item} />
        <div>
          <strong>{item.name}</strong>
          <small>
            {new Date(item.date).toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </small>
        </div>
      </div>
      <div aria-label={item.rating + " out of 5"}>
        {"★".repeat(Math.round(item.rating))}
        {"☆".repeat(5 - Math.round(item.rating))} · {item.rating.toFixed(1)}
      </div>
      <p>
        {more || item.text.length <= 160
          ? item.text
          : item.text.slice(0, 160) + "…"}
      </p>
      {item.text.length > 160 && (
        <button className="link" onClick={() => set(!more)}>
          {more ? "Show less" : "Show more"}
        </button>
      )}
    </article>
  );
}
export function Reviews({
  id,
  onChange,
}: {
  id: string;
  onChange?: SummaryListener;
}) {
  const r = useReviews(api, id, onChange),
    d = r.data;
  const [all, show] = useState(false);
  if (!d)
    return r.error ? (
      <p role="alert">{r.error}</p>
    ) : (
      <div className="skeleton" />
    );
  const n = d.items.length;
  const list = (items: Review[]) =>
    items.map((i) => <Comment key={i.student} item={i} />);
  return (
    <section className="feedback stack">
      {n > 0 ? (
        <>
          <div className="score">
            <img
              alt=""
              width="40"
              height="74"
              src={"data:image/svg+xml," + encodeURIComponent(laurel)}
            />
            {d.average.toFixed(2)}
            <img
              alt=""
              width="40"
              height="74"
              src={"data:image/svg+xml," + encodeURIComponent(laurel)}
            />
          </div>
          <h2>
            {n} {n === 1 ? "review" : "reviews"}
          </h2>
          <div className="breakdown">
            <div>
              {d.distribution.map((count, i) => (
                <div key={i}>
                  {5 - i} <progress max={n} value={count} /> {count}
                </div>
              ))}
            </div>
            {criteria.map((label, i) => (
              <div key={label}>
                {label}
                <strong>{d.categories[i].value.toFixed(1)}</strong>
                <Clay name={symbols[i]} />
              </div>
            ))}
          </div>
          <h3>Students mention</h3>
          <div className="reviewChips">
            {criteria.map((label, i) => (
              <button
                key={label}
                aria-pressed={r.filter === i}
                onClick={() => r.choose(i === r.filter ? -1 : i)}
              >
                <Clay name={symbols[i]} />
                {label} <small>{d.categories[i].mentions}</small>
              </button>
            ))}
          </div>
          <small>Counts include scores of four or five in each category.</small>
          <div className="comments">{list(r.list.slice(0, 6))}</div>
          {!r.list.length && <p>No reviews match this category.</p>}
          <button onClick={() => show(true)}>
            Show all {n} {n === 1 ? "review" : "reviews"}
          </button>
          {all && (
            <Dialog title="All reviews" close={() => show(false)}>
              <div className="comments full">{list(d.items)}</div>
            </Dialog>
          )}
        </>
      ) : (
        <h2>No reviews yet</h2>
      )}
      {d.eligible && (
        <button className="primary" onClick={r.start}>
          {r.mine ? "Edit review" : "Review instructor"}
        </button>
      )}
      {r.mine && (
        <button
          className="link"
          disabled={r.busy}
          onClick={async () => {
            if (await confirmAction("Delete your review?", "Delete"))
              await r.submit(true);
          }}
        >
          Delete review
        </button>
      )}
      {r.error && !r.editing && <p role="alert">{r.error}</p>}
      {r.editing && (
        <Dialog title="Your review" close={() => r.edit(false)}>
          <div className="stack">
            {criteria.map((label, i) => (
              <div key={label}>
                {label}
                <div className="stars">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button
                      key={v}
                      aria-label={label + " " + v}
                      aria-pressed={r.scores[i] === v}
                      onClick={() =>
                        r.rate(r.scores.map((s, j) => (i === j ? v : s)))
                      }
                    >
                      {v <= r.scores[i] ? "★" : "☆"}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <label>
              Review
              <textarea
                maxLength={2000}
                value={r.text}
                onChange={(e) => r.write(e.target.value)}
              />
            </label>
            {r.error && <p role="alert">{r.error}</p>}
            <button
              className="primary"
              disabled={r.busy || !r.text.trim() || r.scores.includes(0)}
              onClick={() => r.submit()}
            >
              Save review
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
