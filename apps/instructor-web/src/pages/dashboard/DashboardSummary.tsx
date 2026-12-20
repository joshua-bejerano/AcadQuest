import { href, recordHref } from "../../routes/routes";
import type { ReactNode } from "react";
import {
  ClipboardList,
  TicketCheck,
  Users,
  FileText,
  Layers,
  Gift,
} from "lucide-react";
import {
  academicZone,
  displayTime,
} from "../../../../../packages/shared/access";
import type { Dashboard } from "../../../../../packages/shared/teaching";
import {
  dashboardTotals,
  quickActions,
} from "../../../../../packages/shared/instructor";
import { Art } from "../../components/Art";

const icons = { ClipboardList, TicketCheck, Users, FileText, Layers, Gift };

export function QuickActions({
  name,
  select,
}: {
  name: string;
  select?: (action: string, index: number) => void;
}) {
  return (
    <section className="panel">
      <div className="spread">
        <h2>Quick Actions</h2>
        <small>{name}</small>
      </div>
      <div className="shortcuts">
        {quickActions.map(([icon, label, action], i) => {
          const Icon = icons[icon];
          return (
            <button key={label} onClick={() => select?.(action, i)}>
              <Icon />
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DashboardSummary({
  data: d,
  room,
  children,
}: {
  room?: string;
  data: Pick<
    Dashboard,
    "classes" | "students" | "average" | "pending" | "upcoming"
  > &
    Partial<Pick<Dashboard, "next">>;
  children: ReactNode;
}) {
  return (
    <>
      <div className="totals">
        {Object.entries(dashboardTotals(d)).map(([label, value], i) => (
          <div key={label}>
            <a
              className="metricLink"
              href={
                i === 3 && d.next?.pending
                  ? recordHref(d.next.pending)
                  : href(
                      ["Classes", "Students", "Grades", "Activities"][i],
                      room,
                    ) +
                    (i === 3 ? (room ? "&" : "?") + "filter=For+grading" : "")
              }
            >
              <strong>{value}</strong>
              <small>{label}</small>
            </a>
          </div>
        ))}
      </div>
      {children}
      <div className="agenda">
        <Art name="Calendar" />
        <div>
          <h3>On your schedule</h3>
          {!d.upcoming.length && <small>No upcoming assessments</small>}
          {d.upcoming.slice(0, 3).map((x, i) => (
            <small key={i}>
              <a href={recordHref({ ...x, section: "Assessments" })}>
                {x.title} · {displayTime(x.time)}
              </a>
            </small>
          ))}
        </div>
      </div>
      <small>
        Scores and awards use dates in {academicZone}. The default range covers
        the last 366 days. Work queues and balances are current.
      </small>
    </>
  );
}
