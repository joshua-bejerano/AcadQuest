import { localTime } from "../../../../../packages/shared/access";
import { Dialog } from "../../components/Controls";
import { DashboardSummary } from "./DashboardSummary";
import { SlidersHorizontal } from "lucide-react";
import React, { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../../services/api";
import { terms, type Dashboard } from "../../../../../packages/shared/teaching";
import type { Room } from "../../../../../packages/shared";
import { recordHref, href, param } from "../../routes/routes";
const accent = "var(--accent)";
const tooltipStyle = {
  contentStyle: {
    backgroundColor: "var(--paper)",
    border: "1px solid var(--border)",
    color: "var(--ink)",
  },
  itemStyle: { color: "var(--ink)" },
  labelStyle: { color: "var(--muted)" },
};
const fmt = (x: number | null) => (x === null ? "No scores" : x + "%");
const date = (t: number) => localTime(t).slice(0, 10);
function Chart({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="panel chart">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Analytics({
  rooms,
  children,
}: {
  rooms: Room[];
  children: (room?: Room) => React.ReactNode;
}) {
  const [data, set] = useState<Dashboard>(),
    [error, warn] = useState(""),
    [filters, change] = useState(() => new URLSearchParams(location.search));
  const options: Record<string, string[]> = {
    room: rooms.map((x) => x.id),
    term: terms,
    type: ["Quiz", "Exam"],
    year: [...new Set(rooms.map((x) => x.year || "").filter(Boolean))],
    semester: [...new Set(rooms.map((x) => x.semester || "").filter(Boolean))],
  };
  const labels: Record<string, string> = {
    room: "Analytics classroom",
    term: "Term",
    type: "Type",
    year: "Academic year",
    semester: "Semester",
    from: "From",
    to: "To",
  };
  useEffect(() => {
    let live = true;
    const q = new URLSearchParams();
    for (const k of Object.keys(labels))
      if (filters.get(k)) q.set(k, filters.get(k)!);
    warn("");
    set(undefined);
    api
      .call("analytics/dashboard?" + q)
      .then((x: Dashboard) => {
        if (live) set(x);
      })
      .catch((e) => {
        if (live) warn(e.message);
      });
    return () => {
      live = false;
    };
  }, [filters, rooms]);
  function update(k: string, value: string) {
    param(k, value);
    change(new URLSearchParams(location.search));
  }
  const [open, toggle] = useState(false),
    [draft, setDraft] = useState(filters);
  const invalidRange =
    !!draft.get("from") &&
    !!draft.get("to") &&
    draft.get("from")! > draft.get("to")!;
  const active = Object.keys(labels).filter((k) => filters.has(k)).length;
  function commit(next: URLSearchParams) {
    for (const k in labels) param(k, next.get(k) || "");
    change(new URLSearchParams(location.search));
    toggle(false);
  }
  function fields(advanced: boolean) {
    function apply(k: string, v: string) {
      if (!advanced) return update(k, v);
      const next = new URLSearchParams(draft);
      next.set(k, v);
      setDraft(next);
    }
    return (
      <div className="filters">
        {Object.entries(labels)
          .filter(([k]) =>
            advanced
              ? !["room", "term"].includes(k)
              : ["room", "term"].includes(k),
          )
          .map(([k, label]) => (
            <label key={k}>
              {label}
              {options[k] ? (
                <select
                  aria-label={label}
                  value={(advanced ? draft : filters).get(k) || ""}
                  onChange={(e) => apply(k, e.target.value)}
                >
                  <option value="">All</option>
                  {options[k].map((x) => (
                    <option key={x} value={x}>
                      {k === "room" ? rooms.find((r) => r.id === x)?.name : x}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  aria-label={label}
                  type="date"
                  value={(advanced ? draft : filters).get(k) || ""}
                  onChange={(e) => apply(k, e.target.value)}
                />
              )}
            </label>
          ))}
      </div>
    );
  }
  const selectedRoom =
    filters.get("room") ||
    new URLSearchParams(location.search).get("class") ||
    rooms[0]?.id;
  const filteredRoom = rooms.find((room) => room.id === filters.get("room"));
  const submissionLabels = ["On time", "Pending", "Late", "Missing"];
  const submissionColors = [
    accent,
    "var(--muted)",
    "var(--warning)",
    "var(--danger)",
  ];
  const d = data;
  return (
    <div className="analytics">
      <div className="filterStrip">
        {fields(false)}
        <button
          onClick={() => {
            setDraft(new URLSearchParams(filters));
            toggle(true);
          }}
        >
          <SlidersHorizontal />
          Filters {active || ""}
        </button>
        {!!active && (
          <button
            className="link"
            onClick={() => commit(new URLSearchParams())}
          >
            Clear all
          </button>
        )}
      </div>
      {open && (
        <Dialog title="Filter academic progress" close={() => toggle(false)}>
          {fields(true)}
          {invalidRange && (
            <p role="alert">The end date must be on or after the start date.</p>
          )}
          <div className="spread">
            <button onClick={() => commit(new URLSearchParams())}>
              Clear all
            </button>
            <button
              className="solid"
              disabled={invalidRange}
              onClick={() => commit(draft)}
            >
              Apply filters
            </button>
          </div>
        </Dialog>
      )}
      {error ? (
        <div>
          <p role="alert">{error}</p>
          <button onClick={() => change(new URLSearchParams(filters))}>
            Try again
          </button>
        </div>
      ) : !d ? (
        <div role="status" aria-label="Loading academic progress">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : (
        <>
          <DashboardSummary data={d} room={selectedRoom}>
            {children(filteredRoom)}
          </DashboardSummary>
          <div className="chartGrid">
            <Chart title="Assessment performance">
              {d.trend.length ? (
                <ResponsiveContainer width="100%" height={225}>
                  <LineChart data={d.trend} margin={{ right: 24, top: 12 }}>
                    <CartesianGrid vertical={false} stroke="var(--line)" />
                    <XAxis
                      dataKey="time"
                      tickFormatter={date}
                      tick={{ fill: "var(--muted)" }}
                      minTickGap={36}
                    />
                    <YAxis
                      domain={[0, 100]}
                      unit="%"
                      width={48}
                      tick={{ fill: "var(--muted)" }}
                    />
                    <Tooltip
                      {...tooltipStyle}
                      labelFormatter={(x, p) =>
                        date(Number(x)) + " · " + (p[0]?.payload.title || "")
                      }
                    />
                    <Line
                      dataKey="average"
                      name="Average"
                      unit="%"
                      stroke={accent}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p>No completed assessments in this period.</p>
              )}
            </Chart>
            <Chart title="Classroom averages">
              {!d.comparison.length && <p>No classrooms match.</p>}
              {d.comparison.map((x, i) => (
                <div key={i}>
                  <div className="spread">
                    <span>{x.name}</span>
                    <b>{fmt(x.average)}</b>
                  </div>
                  {x.average !== null && (
                    <progress
                      aria-label={x.name + " average score"}
                      value={x.average}
                      max="100"
                    />
                  )}
                </div>
              ))}
            </Chart>
            <Chart title="Activity submissions">
              <div className="stacked">
                {d.submissions.map((n, i) =>
                  n ? (
                    <span
                      key={i}
                      style={{
                        flex: n,
                        background: submissionColors[i],
                      }}
                    />
                  ) : null,
                )}
              </div>
              {submissionLabels.map((label, i) => (
                <div key={label} className="spread">
                  <span className="inline">
                    <i
                      className="legendDot"
                      style={{ background: submissionColors[i] }}
                      aria-hidden
                    />
                    {label}
                  </span>
                  <b>{d.submissions[i]}</b>
                </div>
              ))}
            </Chart>
            <Chart title="Score distribution">
              {d.trend.length ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart
                    data={d.distribution.map((count, i) => ({
                      count,
                      range: ["<60", "60–69", "70–79", "80–89", "90–100"][i],
                    }))}
                  >
                    <XAxis
                      dataKey="range"
                      unit="%"
                      interval={0}
                      tick={{ fill: "var(--muted)", fontSize: 10 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      width={30}
                      tick={{ fill: "var(--muted)" }}
                    />
                    <Tooltip {...tooltipStyle} />
                    <Bar
                      dataKey="count"
                      name="Attempts"
                      fill={accent}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p>No graded attempts yet.</p>
              )}
            </Chart>
            <Chart title="Needs review">
              {(
                [
                  ["Enrollment requests", "requests", "Students"],
                  ["Ungraded submissions", "pending", "Activities"],
                  ["Reward requests", "claims", "Redemption requests"],
                  ["Ready to finalize", "finalize", "Assessments"],
                  ["Active assessments", "active", "Assessments"],
                ] as const
              ).map(([label, key, page]) => {
                const record = d.next?.[key];
                return (
                  <a
                    key={key}
                    className="spread metricLink"
                    href={
                      record ? recordHref(record) : href(page, selectedRoom)
                    }
                  >
                    {label}
                    <b>{d[key]}</b>
                  </a>
                );
              })}
            </Chart>
            <Chart title="Recent academic activity">
              {!d.recent.length && <p>No activity yet.</p>}
              {d.recent.slice(0, 4).map((e, i) => (
                <a className="line" key={i} href={recordHref(e)}>
                  {e.title}
                  <small>{date(e.time)}</small>
                </a>
              ))}
            </Chart>
          </div>
          <details className="panel">
            <summary>Merit points and participation</summary>
            <div className="chartGrid">
              <Chart title="Merit earned">
                <p>
                  {d.earned} earned · {d.redeemed} redeemed to date ·{" "}
                  {d.available} available
                </p>
                {d.merits.length > 0 && (
                  <ResponsiveContainer width="100%" height={170}>
                    <BarChart data={d.merits}>
                      <XAxis dataKey="date" tick={{ fill: "var(--muted)" }} />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "var(--muted)" }}
                      />
                      <Tooltip {...tooltipStyle} />
                      <Bar
                        dataKey="earned"
                        fill={accent}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
                {d.comparison.map((x, i) => (
                  <div key={i}>
                    {x.name} · {x.earned}
                    <progress
                      aria-label={x.name + " merits earned"}
                      value={x.earned}
                      max={d.earned || 1}
                    />
                  </div>
                ))}
              </Chart>
              <Chart title="Student engagement">
                {d.engagement.map((x) => (
                  <div key={x.name}>
                    {x.name} ·{" "}
                    {x.rate === null ? "No assignments" : fmt(x.rate)}
                    {x.rate !== null && (
                      <progress
                        aria-label={x.name + " participation"}
                        value={x.rate}
                        max="100"
                      />
                    )}
                  </div>
                ))}
                <p>{d.outstanding} students with pending requirements</p>
                <h3>Most completed lessons</h3>
                {d.topLessons.map((x, i) => (
                  <p key={i}>
                    <a href={recordHref({ ...x, section: "Lessons" })}>
                      {x.title} · {x.count}
                    </a>
                  </p>
                ))}
              </Chart>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
