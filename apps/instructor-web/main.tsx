import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { client } from "../../packages/shared/client";
import type { Room } from "../../packages/shared";
import "./style.css";
const api = client(import.meta.env.VITE_API_URL || "http://localhost:4000");
function Portal() {
  const [user, setUser] = useState(""),
    [rooms, setRooms] = useState<Room[]>([]),
    [selected, select] = useState(""),
    [msg, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [tab, show] = useState("People"),
    [search, filter] = useState("");
  const r = rooms.find((x) => x.id === selected) || rooms[0];
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    notify("");
    try {
      await fn();
      setRooms(await api.rooms());
      notify("Up to date");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(async () => setUser((await api.login()).name));
  }, []);
  const action = (op: string, data: object) =>
    api.call("rooms/" + r.id + "/" + op, data);
  function form(
    label: string,
    fields: string[],
    send: (d: Record<string, string>) => Promise<unknown>,
  ) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          void run(async () => {
            await send(
              Object.fromEntries(new FormData(f)) as Record<string, string>,
            );
            f.reset();
          });
        }}
      >
        {fields.map((k) => (
          <label key={k}>
            {k}
            {["body", "questions", "feedback"].includes(k) ? (
              <textarea name={k} required />
            ) : (
              <input
                required
                name={k}
                type={["email", "password"].includes(k) ? k : "text"}
              />
            )}
          </label>
        ))}
        <button disabled={busy}>{label}</button>
      </form>
    );
  }
  const btn = (label: string, op: string, id: string) => (
    <button disabled={busy} onClick={() => run(() => action(op, { id }))}>
      {label}
    </button>
  );
  const name = (id: string) => r.members.find((m) => m.id === id)?.name;
  return (
    <>
      <header>
        <strong>AcadQuest</strong> Instructor{" "}
        {user && (
          <button
            onClick={async () => {
              try {
                await api.logout();
                location.reload();
              } catch {
                notify("Sign out failed");
              }
            }}
          >
            {user} · Sign out
          </button>
        )}
      </header>
      <small role="status">{busy ? "Updating…" : msg}</small>
      {!user ? (
        <article>
          <h1>Welcome back</h1>
          {form("Sign in", ["email", "password"], async (d) =>
            setUser((await api.login(d)).name),
          )}
        </article>
      ) : (
        <main>
          <aside>
            <h2>Classrooms</h2>
            <input
              aria-label="Search classes"
              placeholder="Search classes"
              onChange={(e) => filter(e.target.value)}
            />
            {rooms
              .filter((x) =>
                x.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((x) => (
                <button
                  className={x === r ? "active" : ""}
                  key={x.id}
                  onClick={() => select(x.id)}
                >
                  {x.name}
                </button>
              ))}
            {form("Create classroom", ["name"], (d) => api.call("rooms", d))}
          </aside>
          {!r ? (
            <h1>Create your first classroom</h1>
          ) : (
            <section key={r.id}>
              <h1>{r.name}</h1>Invite code <code>{r.code}</code>{" "}
              <button onClick={() => run(async () => {})}>Refresh</button>
              <nav>
                {[
                  "People",
                  "Lessons",
                  "Assessments",
                  "Activities",
                  "Rewards",
                ].map((x) => (
                  <button
                    key={x}
                    className={tab === x ? "active" : ""}
                    onClick={() => show(x)}
                  >
                    {x}
                  </button>
                ))}
              </nav>
              {tab === "People" &&
                (r.members.length
                  ? r.members.map((m) => (
                      <article key={m.id}>
                        {m.name}{" "}
                        {m.active
                          ? " · Enrolled"
                          : btn("Approve", "approveStudent", m.id)}
                      </article>
                    ))
                  : "Share the invite code to enroll students.")}
              {tab === "Lessons" && (
                <>
                  {form("Publish lesson", ["title", "body"], (d) =>
                    action("lesson", d),
                  )}
                  {r.lessons.map((l) => (
                    <article key={l.id}>
                      {l.title} · {l.done.length} completed{" "}
                      {l.file ? (
                        " · PDF attached"
                      ) : (
                        <label>
                          Attach PDF
                          <input
                            type="file"
                            accept="application/pdf"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const data = new FormData();
                                data.append("file", file);
                                void run(() =>
                                  api.call("files/" + r.id + "/" + l.id, data),
                                );
                              }
                            }}
                          />
                        </label>
                      )}
                    </article>
                  ))}
                </>
              )}
              {tab === "Assessments" && (
                <>
                  <p>
                    Set the attempt duration in seconds, availability in minutes
                    and passing percentage. Enter questions as JSON with a
                    zero-based answer key.
                  </p>
                  <code>
                    {JSON.stringify([
                      {
                        prompt: "2 + 2?",
                        choices: ["3", "4"],
                        key: 1,
                        tie: true,
                      },
                    ])}
                  </code>
                  {form(
                    "Publish quiz",
                    ["title", "seconds", "minutes", "pass", "questions"],
                    (d) =>
                      action("quiz", {
                        ...d,
                        questions: JSON.parse(d.questions),
                      }),
                  )}
                  {r.quizzes.map((q) => (
                    <article key={q.id}>
                      <h2>{q.title}</h2>
                      {q.final
                        ? "Finalized"
                        : Date.now() < q.end
                          ? btn("Close now", "close", q.id)
                          : btn("Finalize", "finalize", q.id)}
                      {r.attempts
                        .filter((a) => a.quiz === q.id)
                        .map((a) => (
                          <p key={a.student}>
                            {name(a.student)} · {a.score ?? "In progress"} /{" "}
                            {q.questions.length}
                          </p>
                        ))}
                    </article>
                  ))}
                </>
              )}
              {tab === "Activities" && (
                <>
                  {form("Assign activity", ["title"], (d) =>
                    action("activity", d),
                  )}
                  {r.tasks.map((t) => (
                    <article key={t.id}>
                      <h2>{t.title}</h2>
                      {t.work.map((w) => (
                        <div key={w.student}>
                          {name(w.student)} · {w.text}
                          {w.file && (
                            <button
                              onClick={() =>
                                run(async () => {
                                  location.assign(
                                    (
                                      await api.call(
                                        "files/" + r.id + "/" + t.id,
                                        { student: w.student },
                                      )
                                    ).url,
                                  );
                                })
                              }
                            >
                              Download PDF
                            </button>
                          )}
                          {form("Grade", ["grade", "feedback"], (d) =>
                            action("grade", {
                              ...d,
                              id: t.id,
                              student: w.student,
                            }),
                          )}
                        </div>
                      ))}
                    </article>
                  ))}
                </>
              )}
              {tab === "Rewards" && (
                <>
                  {form("Offer reward", ["title", "cost"], (d) =>
                    action("reward", d),
                  )}
                  {r.claims.map((c) => (
                    <article key={c.id}>
                      {name(c.student)} · {c.title} · {c.status}
                      {c.status === "pending" && (
                        <>
                          {btn("Approve", "approve", c.id)}
                          {btn("Reject", "reject", c.id)}
                        </>
                      )}
                      {c.status === "approved" &&
                        form("Apply privilege", ["voucher", "record"], (d) =>
                          action("consume", { ...d, id: c.id }),
                        )}
                      {c.record}
                    </article>
                  ))}
                </>
              )}
            </section>
          )}
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Portal />);
