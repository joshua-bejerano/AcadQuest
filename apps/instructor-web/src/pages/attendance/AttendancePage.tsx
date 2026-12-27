import { Avatar } from "../../components/Avatar";
import { useEffect, useState, type FormEvent, type RefObject } from "react";
import {
  CalendarDays,
  Check,
  Clock,
  FileSpreadsheet,
  FileText,
  X,
  Minus,
} from "lucide-react";
import type { AttendanceStatus, Room } from "../../../../../packages/shared";
import {
  attendanceCounts,
  attendanceReport,
  attendanceStatuses,
  lastClassDate,
  slotIssue,
  slotTime,
  weekdays,
  weekdayOf,
} from "../../../../../packages/shared/attendance";
import { useAttendance } from "../../../../../packages/shared/useAttendance";
import { academicZone } from "../../../../../packages/shared/access";
import { api } from "../../services/api";
import { Art } from "../../components/Art";
import { DataTable } from "../../components/DataTable";
import { confirmAction, Dialog, Segments } from "../../components/Controls";

type Props = {
  room: Room;
  target?: string;
  requestError: string;
  busy: boolean;
  dirty: RefObject<boolean>;
  action: (op: string, data: object) => Promise<unknown>;
  run: (fn: () => Promise<unknown>) => Promise<void>;
};

const icons = { Present: Check, Absent: X, Late: Clock, Excused: Minus };

function Choices({
  name,
  value,
  choose,
  disabled,
}: {
  disabled: boolean;
  name: string;
  value?: AttendanceStatus;
  choose: (status: AttendanceStatus) => void;
}) {
  return (
    <div className="rollChoices" role="group" aria-label={name}>
      {attendanceStatuses.map((status) => {
        const Icon = icons[status];
        return (
          <button
            key={status}
            disabled={disabled}
            data-status={status}
            aria-pressed={value === status}
            onClick={() => choose(status)}
          >
            <Icon aria-hidden />
            {status}
          </button>
        );
      })}
    </div>
  );
}

export function AttendancePage({
  room,
  target,
  requestError,
  busy,
  action,
  run,
  dirty,
}: Props) {
  const roll = useAttendance(room, target);
  const [schedule, manage] = useState(false);
  const [day, setDay] = useState(weekdayOf(roll.date));
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [error, warn] = useState("");
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    dirty.current = roll.dirty;
    return () => {
      dirty.current = false;
    };
  }, [dirty, roll.dirty]);

  function toTop() {
    window.scrollTo({ top: 0 });
  }
  async function leave(next: () => void) {
    if (
      roll.dirty &&
      !(await confirmAction(
        "Discard unsaved attendance?",
        "Discard",
        "Your changes for this session will be lost.",
        true,
      ))
    )
      return;
    roll.reset();
    warn("");
    next();
  }
  async function saveSchedule(
    slots: NonNullable<Room["schedule"]>,
    id?: string,
  ) {
    warn("");
    await run(async () => {
      await action("scheduleSlots", {
        slots,
        previousIds: roll.slots.map((s) => s.id),
      });
      if (id) {
        roll.select(lastClassDate(slots.filter((s) => s.id === id)), id);
        manage(false);
      }
    });
  }
  function addSlot(event: FormEvent) {
    event.preventDefault();
    const next = { id: crypto.randomUUID(), day, start, end };
    const issue = slotIssue(roll.slots, next);
    if (issue) return warn(issue);
    void saveSchedule([...roll.slots, next], next.id);
  }
  async function bulk(status: AttendanceStatus) {
    if (
      !roll.remaining &&
      !(await confirmAction(
        "Mark everyone " + status + "?",
        "Mark all " + status,
        "This replaces individual marks for this session.",
      ))
    )
      return;
    roll.bulk(status);
  }
  async function save() {
    const payload = roll.payload;
    if (!payload) return;
    await run(async () => {
      await action("saveAttendance", payload);
      roll.reset();
    });
    toTop();
  }
  async function download(format: "xlsx" | "pdf") {
    warn("");
    setExporting(true);
    const report = attendanceReport(
      room,
      format,
      roll.historyDate,
      roll.historyStudent,
    );
    try {
      const bytes = await api.call(report.path);
      const link = document.createElement("a");
      const url = URL.createObjectURL(new Blob([bytes], { type: report.mime }));
      link.href = url;
      link.download = report.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setExporting(false);
    }
  }
  const counts = roll.records ? roll.totals : roll.counts;
  const summary = (
    <div className="totals" aria-label="Attendance summary">
      {attendanceStatuses.map((status) => (
        <div key={status}>
          <div>
            <strong>{counts[status]}</strong>
            <small>{status}</small>
          </div>
        </div>
      ))}
    </div>
  );
  const scheduleForm = (
    <section className="records">
      <small>
        Set class times for {room.name} · {academicZone}
      </small>
      {roll.slots.map((s) => (
        <div className="line" key={s.id}>
          <b>
            {weekdays[s.day]} · {slotTime(s)}
          </b>
          <button
            className="link destructive"
            disabled={busy}
            onClick={async () => {
              if (
                await confirmAction(
                  "Remove this class time?",
                  "Remove time",
                  "Saved sessions will still be available in Records.",
                  true,
                )
              )
                await saveSchedule(
                  roll.slots.filter((other) => other.id !== s.id),
                );
            }}
          >
            Remove
          </button>
        </div>
      ))}
      {roll.slots.length < 14 && (
        <form aria-busy={busy} onSubmit={addSlot}>
          <label>
            Day
            <select
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
            >
              {weekdays.map((name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="twoFields">
            <label>
              Starts
              <input
                type="time"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              Ends
              <input
                type="time"
                required
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </div>
          {error && <div role="alert">{error}</div>}
          <div className="formActions">
            <button className="primary" disabled={busy}>
              Add class time
            </button>
          </div>
        </form>
      )}
    </section>
  );
  const take = "Take attendance";
  const records = "Records & exports";
  return (
    <div className="analytics attendancePage">
      <div className="spread">
        <Segments
          options={[take, records]}
          current={roll.records ? records : take}
          set={(next) => {
            if ((next === records) !== roll.records)
              void leave(() => roll.showRecords(next === records));
          }}
        />
        {!roll.records &&
          (!!roll.slots.length || roll.saved) &&
          !roll.reviewing && (
            <button
              disabled={roll.dirty || busy}
              onClick={() => {
                warn("");
                manage(true);
              }}
              aria-haspopup="dialog"
            >
              <CalendarDays />
              Manage schedule
            </button>
          )}
      </div>
      {roll.records && error && <div role="alert">{error}</div>}
      {roll.records ? (
        <>
          <div className="filterStrip">
            <div className="filters">
              <label>
                Date
                <input
                  type="date"
                  value={roll.historyDate}
                  onChange={(e) => roll.filterDate(e.target.value)}
                />
              </label>
              <label>
                Student
                <select
                  value={roll.historyStudent}
                  onChange={(e) => roll.filterStudent(e.target.value)}
                >
                  <option value="">All students</option>
                  {room.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              disabled={exporting || !roll.history.length}
              onClick={() => void download("pdf")}
            >
              <FileText />
              PDF
            </button>
            <button
              disabled={exporting || !roll.history.length}
              onClick={() => void download("xlsx")}
            >
              <FileSpreadsheet />
              Excel (.xlsx)
            </button>
          </div>
          {roll.history.length ? (
            <>
              {summary}
              <DataTable
                headers={["Session", ...attendanceStatuses, "Actions"]}
                rows={roll.history.map((record) => ({
                  ...record,
                  counts: attendanceCounts(record.marks),
                }))}
                values={(record) => [
                  record.date + record.slot.start,
                  ...attendanceStatuses.map((status) => record.counts[status]),
                ]}
                toolbar={<h2>Saved sessions</h2>}
                renderRow={(record) => (
                  <tr key={record.id}>
                    <th scope="row">
                      {record.date}
                      <small>{slotTime(record.slot)}</small>
                    </th>
                    {attendanceStatuses.map((status) => (
                      <td key={status}>{record.counts[status]}</td>
                    ))}
                    <td>
                      <button
                        onClick={() => {
                          roll.select(record.date, record.slot.id);
                          warn("");
                          toTop();
                        }}
                      >
                        View &amp; edit
                      </button>
                    </td>
                  </tr>
                )}
              />
            </>
          ) : (
            <div className="empty">
              <Art name="Calendar" />
              <h3>No saved sessions</h3>
              {roll.historyDate || roll.historyStudent ? (
                <button
                  onClick={() => {
                    roll.filterDate("");
                    roll.filterStudent("");
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <p>Review and save attendance to see it here.</p>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {schedule && (
            <Dialog
              title="Weekly schedule"
              close={() => {
                if (!busy) {
                  manage(false);
                  warn("");
                }
              }}
            >
              {requestError && <p role="alert">{requestError}</p>}
              {scheduleForm}
            </Dialog>
          )}
          {!roll.slots.length && !roll.saved && !roll.dirty && !schedule && (
            <section className="panel">
              <h2>Weekly schedule</h2>
              {scheduleForm}
            </section>
          )}
          {(!!roll.slots.length || roll.saved || roll.dirty) && (
            <>
              {roll.reviewing ? (
                <div>
                  <h2>Review attendance</h2>
                  <p>
                    {room.name} · {roll.date} ·{" "}
                    {roll.slot && slotTime(roll.slot)}
                  </p>
                </div>
              ) : (
                <div className="filterStrip">
                  <div className="filters">
                    <label>
                      Session
                      <select
                        aria-label={"Scheduled session · " + academicZone}
                        value={roll.selected}
                        onChange={(e) => {
                          const next = roll.options[Number(e.target.value)];
                          if (next)
                            void leave(() => roll.select(next.date, next.id));
                        }}
                      >
                        {roll.selected === -1 && (
                          <option value={-1}>No scheduled session</option>
                        )}
                        {roll.options.map((option, index) => (
                          <option key={option.date + option.id} value={index}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Date
                      <input
                        aria-label="Class date"
                        type="date"
                        value={roll.date}
                        onChange={(e) => {
                          const date = e.target.value;
                          if (date && date !== roll.date)
                            void leave(() => roll.select(date));
                        }}
                      />
                    </label>
                  </div>
                  <small>
                    {roll.slot && (
                      <span className="sessionTime">
                        {slotTime(roll.slot)} ·{" "}
                      </span>
                    )}
                    {academicZone}
                  </small>
                </div>
              )}
              {!roll.slot && (
                <div className="empty">
                  <Art name="Calendar" />
                  <h3>No session on this date</h3>
                  <p>Choose another date or add a class time.</p>
                </div>
              )}
              {roll.slot &&
                (roll.students.length ? (
                  <>
                    {summary}
                    <section className="panel">
                      <div className="spread">
                        <h2>
                          {roll.students.length}{" "}
                          {roll.students.length === 1 ? "student" : "students"}
                        </h2>
                        <small
                          aria-live="polite"
                          role={
                            roll.saved && !roll.dirty ? "status" : undefined
                          }
                        >
                          {roll.progress}
                        </small>
                      </div>
                      {roll.stale && (
                        <div role="alert">
                          This session changed. Check your marks, then discard
                          this draft to load the latest version.
                        </div>
                      )}
                      {!roll.reviewing && (
                        <div className="line">
                          <b>
                            {roll.remaining
                              ? "Mark unmarked students"
                              : "Mark everyone"}
                          </b>
                          <Choices
                            disabled={busy || roll.stale}
                            name="Bulk marking"
                            choose={bulk}
                          />
                        </div>
                      )}
                      {roll.students.map((id) => {
                        const name = roll.names.get(id) || "Former student";
                        const status = roll.values[id];
                        const Icon = icons[status];
                        return (
                          <div key={id} className="line">
                            <span className="inline">
                              <Avatar
                                name={name}
                                photo={
                                  room.members.find((m) => m.id === id)?.photo
                                }
                              />
                              {name}
                            </span>
                            {roll.reviewing ? (
                              <span
                                className="inline badge"
                                data-status={status}
                              >
                                <Icon aria-hidden />
                                {status}
                              </span>
                            ) : (
                              <Choices
                                disabled={busy || roll.stale}
                                name={"Attendance for " + name}
                                value={status}
                                choose={(s) => roll.mark(id, s)}
                              />
                            )}
                          </div>
                        );
                      })}
                    </section>
                    <div
                      className="editorActions"
                      data-long={roll.students.length > 6}
                    >
                      {roll.dirty && (
                        <button
                          className="link"
                          disabled={busy}
                          onClick={() => void leave(() => {})}
                        >
                          Discard changes
                        </button>
                      )}
                      {roll.reviewing ? (
                        <>
                          <button
                            disabled={busy}
                            onClick={() => roll.review(false)}
                          >
                            Edit marks
                          </button>
                          <button
                            className="primary"
                            disabled={busy || !roll.payload}
                            onClick={save}
                          >
                            {roll.saved
                              ? "Update attendance"
                              : "Save attendance"}
                          </button>
                        </>
                      ) : (
                        <button
                          className="primary"
                          disabled={busy || !roll.canReview}
                          onClick={() => {
                            roll.review(true);
                            toTop();
                          }}
                        >
                          Review attendance
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="empty">
                    <Art name="Students" />
                    <h3>No enrolled students yet</h3>
                    <p>
                      Approve enrollment requests in Students to start taking
                      attendance.
                    </p>
                  </div>
                ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
