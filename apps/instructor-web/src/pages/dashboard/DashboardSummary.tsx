import { href, recordHref } from "../../routes/routes";
import {
  academicZone,
  displayTime,
} from "../../../../../packages/shared/access";
import type { Dashboard } from "../../../../../packages/shared/teaching";
import { dashboardTotals } from "../../../../../packages/shared/instructor";
import { Art } from "../../components/Art";

export function DashboardSummary({
  data: d,
  room,
}: {
  room?: string;
  data: Pick<
    Dashboard,
    "classes" | "students" | "average" | "pending" | "upcoming"
  > &
    Partial<Pick<Dashboard, "next">>;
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
