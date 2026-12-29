import { Avatar } from "../Headers";
import { useNavigationGuard } from "../../navigation";
import { useContext, useState } from "react";
import { View, Pressable, useWindowDimensions } from "react-native";
import { usePreventRemove } from "expo-router";
import {
  Check,
  Clock,
  Minus,
  X,
  Users,
  BookOpen,
  CalendarDays,
  FileSpreadsheet,
  FileText,
} from "lucide-react-native";
import { DatePicker, ClockPicker } from "../DatePicker";
import { randomUUID } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { AttendanceStatus, Room } from "../../../../packages/shared";
import {
  attendanceCounts,
  attendanceReport,
  attendanceStatuses,
  lastClassDate,
  slotIssue,
  slotTime,
  weekdayOf,
  weekdays,
} from "../../../../packages/shared/attendance";
import { useAttendance } from "../../../../packages/shared/useAttendance";
import { sizes } from "../../../../packages/shared/design";
import { academicZone } from "../../../../packages/shared/access";
import { api } from "../session";
import { RequestState } from "./RecordSheet";
import { FormSheet, Sheet, useDialog, usePrompt } from "../Sheet";
import { Button, Card, Options, Summary } from "../controls";
import { Text } from "../../Type";
import { palette as c, Row, s } from "../../ui";
import type { Action } from "./Management";

const icon = { Present: Check, Absent: X, Late: Clock, Excused: Minus };
const tone = {
  Present: "positive",
  Absent: "danger",
  Late: "warning",
  Excused: "muted",
} as const;
const dateValue = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

function Choices({
  name,
  value,
  choose,
  disabled,
  wrap,
}: {
  wrap: boolean;
  disabled: boolean;
  name: string;
  value?: AttendanceStatus;
  choose: (s: AttendanceStatus) => void;
}) {
  return (
    <View style={[s.row, { gap: 6, flexWrap: "wrap", alignItems: "stretch" }]}>
      {attendanceStatuses.map((status) => {
        const selected = status === value;
        const color = selected ? c[tone[status]] : c.ink;
        const Icon = icon[status];
        return (
          <Pressable
            key={status}
            accessibilityRole="button"
            disabled={disabled}
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={name + ", " + status}
            onPress={() => choose(status)}
            style={({ pressed }) => [
              s.button,
              {
                flexGrow: 1,
                flexBasis: wrap ? "46%" : "20%",
                paddingHorizontal: 6,
                paddingVertical: 6,
                gap: 4,
                borderStyle: disabled ? "dashed" : "solid",
                borderColor: selected ? color : c.border,
                backgroundColor: selected
                  ? color + "10"
                  : pressed
                    ? c.selected
                    : "transparent",
              },
            ]}
          >
            <Icon size={16} color={color} />
            <Text style={[s.label, { fontSize: sizes.caption, color }]}>
              {status}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Attendance({
  target,
  room,
  rooms,
  chooseRoom,
  act,
  toTop,
  busy,
}: {
  room: Room;
  rooms: Room[];
  target?: string;
  chooseRoom: (id: string) => void;
  act: Action;
  toTop: () => void;
  busy: boolean;
}) {
  const notify = useDialog();
  const roll = useAttendance(room, target);
  const [marking, markingOpen] = useState(false);
  const [schedule, manage] = useState(false);
  const [confirmRemoval, prompt] = usePrompt();
  const { error: requestError } = useContext(RequestState);
  const [day, setDay] = useState(weekdays[weekdayOf(roll.date)]);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [picker, pick] = useState("");
  const [calendar, setCalendar] = useState(new Date(roll.date + "T12:00:00"));
  const [error, warn] = useState("");
  const [exporting, setExporting] = useState(false);

  function leave(next: () => void) {
    function proceed() {
      roll.reset();
      warn("");
      if (roll.dirty) requestAnimationFrame(next);
      else next();
    }
    if (!roll.dirty) return proceed();
    notify(
      "Discard unsaved attendance?",
      "Your changes for this session will be lost.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: proceed },
      ],
    );
  }
  useNavigationGuard(
    roll.dirty || busy
      ? (next) => {
          if (!busy) leave(next);
        }
      : undefined,
  );
  usePreventRemove(roll.dirty, ({ repeat }) => {
    if (!busy) leave(repeat);
  });
  function changeDate(date: string) {
    pick("");
    if (date !== roll.date) leave(() => roll.select(date));
  }
  function addSlot() {
    const next = { id: randomUUID(), day: weekdays.indexOf(day), start, end };
    const issue = slotIssue(roll.slots, next);
    if (issue) return warn(issue);
    warn("");
    act(
      "scheduleSlots",
      {
        slots: [...roll.slots, next],
        previousIds: roll.slots.map((s) => s.id),
      },
      () => {
        roll.select(lastClassDate([next]), next.id);
        manage(false);
        toTop();
      },
    );
  }
  function removeSlot(id: string) {
    confirmRemoval(
      "Remove this class time?",
      "Saved sessions will still be available in Records.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () =>
            act("scheduleSlots", {
              slots: roll.slots.filter((slot) => slot.id !== id),
              previousIds: roll.slots.map((s) => s.id),
            }),
        },
      ],
    );
  }
  function bulk(status: AttendanceStatus) {
    if (roll.remaining) return roll.bulk(status);
    notify(
      "Mark everyone " + status + "?",
      "This replaces individual marks for this session.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Mark all " + status, onPress: () => roll.bulk(status) },
      ],
    );
  }
  async function download(format: "xlsx" | "pdf") {
    if (exporting) return;
    setExporting(true);
    warn("");
    const report = attendanceReport(
      room,
      format,
      roll.historyDate,
      roll.historyStudent,
    );
    const file = new File(
      Paths.cache,
      randomUUID() + "-Cogni-attendance." + format,
    );
    try {
      if (!(await Sharing.isAvailableAsync()))
        throw Error("File sharing is unavailable on this device.");
      const bytes = await api.call(report.path);
      await file.write(bytes);
      await Sharing.shareAsync(file.uri, {
        mimeType: report.mime,
        dialogTitle: "Export attendance report",
      });
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setExporting(false);
      if (file.exists) file.delete();
    }
  }
  const { width, fontScale } = useWindowDimensions();
  const available = (width - 2 * sizes.gutter) / fontScale;
  const choiceProps = { wrap: available < 300, disabled: busy || roll.stale };
  const summary = (
    <Summary
      compact={available >= 330}
      values={roll.records ? roll.totals : roll.counts}
    />
  );
  const [clock, setClock] = useState<{ label: string; time: string }>();
  function timeField(label: string, value: string) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setClock({ label, time: value || "09:00" })}
        style={[s.input, s.fill]}
      >
        <Text style={s.note}>{label}</Text>
        <Text style={s.body}>{value || "Choose time"}</Text>
      </Pressable>
    );
  }
  const scheduleForm = (
    <>
      <Text style={s.note}>Set class times · {academicZone}</Text>
      {roll.slots.map((slot) => (
        <View key={slot.id} style={s.row}>
          <Text style={[s.body, s.fill]}>
            {weekdays[slot.day]} · {slotTime(slot)}
          </Text>
          <Button
            label="Remove"
            disabled={busy}
            onPress={() => removeSlot(slot.id)}
          />
        </View>
      ))}
      {roll.slots.length < 14 && (
        <>
          <Options items={weekdays} value={day} set={setDay} />
          <View style={s.row}>
            {timeField("Starts", start)}
            {timeField("Ends", end)}
          </View>
          {clock && (
            <FormSheet
              footer={
                <Button
                  primary
                  label="Apply"
                  onPress={() => {
                    (clock.label === "Starts" ? setStart : setEnd)(clock.time);
                    setClock(undefined);
                  }}
                />
              }
              title={clock.label}
              close={() => setClock(undefined)}
            >
              <ClockPicker
                value={clock.time}
                set={(time) => setClock({ ...clock, time })}
              />
            </FormSheet>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: c.danger }}>
              {error}
            </Text>
          )}
        </>
      )}
    </>
  );
  const records = "Records & exports";
  const take = "Take attendance";
  return (
    <View style={{ gap: 16 }}>
      {rooms.length > 1 ? (
        <Row title={room.name} icon={BookOpen} open={() => pick("Class")} />
      ) : (
        <Text style={s.note}>{room.name}</Text>
      )}
      <Options
        items={[take, records]}
        value={roll.records ? records : take}
        set={(v) => {
          if ((v === records) !== roll.records)
            leave(() => roll.showRecords(v === records));
        }}
      />
      {picker === "Class" && (
        <Sheet title="Select class" close={() => pick("")}>
          {rooms.map((r) => (
            <Button
              key={r.id}
              label={r.name}
              primary={r.id === room.id}
              onPress={() => {
                pick("");
                if (r.id !== room.id) leave(() => chooseRoom(r.id));
              }}
            />
          ))}
        </Sheet>
      )}
      {roll.records && !!error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      )}
      {roll.records ? (
        <>
          <View>
            <Row
              icon={CalendarDays}
              title={roll.historyDate || "All dates"}
              open={() => pick("Date")}
            />
            <Row
              icon={Users}
              title={roll.names.get(roll.historyStudent) || "All students"}
              open={() => pick("Student")}
            />
          </View>
          {picker === "Student" && (
            <Sheet title="Filter by student" close={() => pick("")}>
              <Button
                label="All students"
                onPress={() => {
                  roll.filterStudent("");
                  pick("");
                }}
              />
              {room.members.map((m) => (
                <Button
                  key={m.id}
                  label={m.name}
                  primary={roll.historyStudent === m.id}
                  onPress={() => {
                    roll.filterStudent(m.id);
                    pick("");
                  }}
                />
              ))}
            </Sheet>
          )}
          {picker === "Date" && (
            <Sheet title="Filter by date" close={() => pick("")}>
              <Button
                label="All dates"
                onPress={() => {
                  roll.filterDate("");
                  pick("");
                }}
              />
              {Array.from(new Set(room.attendance?.map((r) => r.date)))
                .sort()
                .reverse()
                .map((date) => (
                  <Button
                    key={date}
                    label={date}
                    primary={roll.historyDate === date}
                    onPress={() => {
                      roll.filterDate(date);
                      pick("");
                    }}
                  />
                ))}
            </Sheet>
          )}
          {roll.history.length ? (
            <>
              {summary}
              <View style={s.row}>
                <View style={s.fill}>
                  <Button
                    label="PDF"
                    icon={FileText}
                    disabled={exporting}
                    onPress={() => void download("pdf")}
                  />
                </View>
                <View style={s.fill}>
                  <Button
                    label="Excel"
                    icon={FileSpreadsheet}
                    disabled={exporting}
                    onPress={() => void download("xlsx")}
                  />
                </View>
              </View>
              <Text style={s.heading}>
                Saved sessions · {roll.history.length}
              </Text>
              {roll.history.map((record) => {
                const totals = attendanceCounts(record.marks);
                return (
                  <Row
                    key={record.id}
                    icon={CalendarDays}
                    title={
                      weekdays[weekdayOf(record.date)] + " · " + record.date
                    }
                    detail={slotTime(record.slot)}
                    description={attendanceStatuses
                      .map((s) => totals[s] + " " + s)
                      .join(" · ")}
                    open={() => {
                      roll.select(record.date, record.slot.id);
                      warn("");
                      toTop();
                    }}
                  />
                );
              })}
            </>
          ) : (
            <Card title="No saved sessions">
              {roll.historyDate || roll.historyStudent ? (
                <Button
                  label="Clear filters"
                  onPress={() => {
                    roll.filterDate("");
                    roll.filterStudent("");
                  }}
                />
              ) : (
                <Text style={s.note}>
                  Review and save attendance to see it here.
                </Text>
              )}
            </Card>
          )}
        </>
      ) : (
        <>
          {schedule && (
            <FormSheet
              dirty={
                day !== weekdays[weekdayOf(roll.date)] ||
                start !== "09:00" ||
                end !== "10:00"
              }
              footer={
                roll.slots.length < 14 && (
                  <Button
                    label="Add class time"
                    primary
                    disabled={busy}
                    onPress={addSlot}
                  />
                )
              }
              title="Weekly schedule"
              busy={busy}
              prompt={prompt}
              close={() => {
                manage(false);
                setDay(weekdays[weekdayOf(roll.date)]);
                setStart("09:00");
                setEnd("10:00");
                warn("");
              }}
            >
              {!!requestError && (
                <Text accessibilityRole="alert" style={{ color: c.danger }}>
                  {requestError}
                </Text>
              )}
              {scheduleForm}
            </FormSheet>
          )}
          {!roll.slots.length && !roll.saved && !roll.dirty && !schedule && (
            <Button
              label="Set weekly schedule"
              primary
              onPress={() => manage(true)}
            />
          )}
          {(!!roll.slots.length || roll.saved || roll.dirty) && (
            <>
              {!roll.reviewing && (
                <>
                  <View>
                    <Row
                      title={weekdays[weekdayOf(roll.date)] + " · " + roll.date}
                      detail={
                        roll.slot
                          ? slotTime(roll.slot) + " · " + academicZone
                          : "No scheduled session"
                      }
                      icon={CalendarDays}
                      open={() => pick("Session")}
                    />
                  </View>
                  <Button
                    label="Manage schedule"
                    disabled={roll.dirty || busy}
                    onPress={() => {
                      manage(true);
                      warn("");
                    }}
                  />
                  {picker === "Session" && (
                    <Sheet title="Scheduled session" close={() => pick("")}>
                      <Button
                        label="Jump to date"
                        icon={CalendarDays}
                        onPress={() => {
                          setCalendar(new Date(roll.date + "T12:00:00"));
                          pick("Calendar");
                        }}
                      />
                      {roll.options.map((option, index) => (
                        <Button
                          key={option.date + option.id}
                          label={option.label}
                          primary={roll.selected === index}
                          onPress={() => {
                            pick("");
                            if (index !== roll.selected)
                              leave(() => roll.select(option.date, option.id));
                          }}
                        />
                      ))}
                    </Sheet>
                  )}
                  {picker === "Calendar" && (
                    <DatePicker
                      title="Class date"
                      value={dateValue(calendar)}
                      close={() => pick("")}
                      apply={changeDate}
                    />
                  )}
                </>
              )}
              {!roll.slot && (
                <Text style={s.note}>
                  Choose another date or add a class time.
                </Text>
              )}
              {roll.slot &&
                (roll.students.length ? (
                  <>
                    <Button
                      label={roll.saved ? "Edit attendance" : "Mark attendance"}
                      primary
                      onPress={() => markingOpen(true)}
                    />
                    {marking && (
                      <FormSheet
                        busy={busy}
                        dirty={roll.dirty}
                        title={
                          roll.reviewing
                            ? "Review attendance"
                            : "Mark attendance"
                        }
                        close={() => {
                          roll.reset();
                          markingOpen(false);
                        }}
                        step={roll.reviewing ? "review" : "mark"}
                        footer={
                          roll.reviewing ? (
                            <Button
                              label={
                                roll.saved
                                  ? "Update attendance"
                                  : "Save attendance"
                              }
                              disabled={!roll.payload || busy}
                              primary
                              onPress={() => {
                                if (roll.payload) {
                                  act("saveAttendance", roll.payload, () => {
                                    roll.reset();
                                    markingOpen(false);
                                    toTop();
                                  });
                                }
                              }}
                            />
                          ) : (
                            <Button
                              label="Review attendance"
                              primary
                              disabled={busy || !roll.canReview}
                              onPress={() => {
                                roll.review(true);
                              }}
                            />
                          )
                        }
                      >
                        {!!requestError && (
                          <Text
                            accessibilityRole="alert"
                            style={{ color: c.danger }}
                          >
                            {requestError}
                          </Text>
                        )}
                        <Text style={s.note}>
                          {roll.date} · {slotTime(roll.slot)}
                        </Text>
                        {roll.reviewing && (
                          <Button
                            label="Edit marks"
                            onPress={() => roll.review(false)}
                          />
                        )}
                        {summary}
                        <View
                          style={[
                            s.row,
                            {
                              flexWrap: "wrap",
                              justifyContent: "space-between",
                            },
                          ]}
                        >
                          <Text accessibilityRole="header" style={s.heading}>
                            {roll.students.length}{" "}
                            {roll.students.length === 1
                              ? "student"
                              : "students"}
                          </Text>
                          <Text
                            accessibilityLiveRegion="polite"
                            style={[
                              s.note,
                              roll.saved &&
                                !roll.dirty && { color: c.positive },
                            ]}
                          >
                            {roll.progress}
                          </Text>
                        </View>
                        {roll.stale && (
                          <Text
                            accessibilityRole="alert"
                            style={{ color: c.danger }}
                          >
                            This session changed. Check your marks, then discard
                            this draft to load the latest version.
                          </Text>
                        )}
                        {!roll.reviewing && (
                          <>
                            <Text style={s.label}>
                              {roll.remaining
                                ? "Mark unmarked students"
                                : "Mark everyone"}
                            </Text>
                            <Choices
                              {...choiceProps}
                              name="Bulk marking"
                              choose={bulk}
                            />
                          </>
                        )}
                        {roll.students.map((id) => {
                          const name = roll.names.get(id) || "Former student";
                          const status = roll.values[id];
                          const Icon = icon[status];
                          return (
                            <View
                              key={id}
                              style={[
                                roll.reviewing && s.row,
                                {
                                  borderTopWidth: 1,
                                  borderColor: c.line,
                                  paddingTop: 12,
                                  gap: 8,
                                },
                              ]}
                            >
                              <View style={[s.row, roll.reviewing && s.fill]}>
                                <Avatar
                                  name={name}
                                  photo={
                                    room.members.find((m) => m.id === id)?.photo
                                  }
                                  size={36}
                                />
                                <Text style={s.label}>{name}</Text>
                              </View>
                              {roll.reviewing ? (
                                <View style={[s.row, { gap: 6 }]}>
                                  <Icon size={16} color={c[tone[status]]} />
                                  <Text
                                    style={[s.note, { color: c[tone[status]] }]}
                                  >
                                    {status}
                                  </Text>
                                </View>
                              ) : (
                                <Choices
                                  {...choiceProps}
                                  name={name}
                                  value={roll.values[id]}
                                  choose={(status) => roll.mark(id, status)}
                                />
                              )}
                            </View>
                          );
                        })}
                      </FormSheet>
                    )}
                  </>
                ) : (
                  <Card title="No enrolled students yet">
                    <Text style={s.note}>
                      Approve enrollment requests in Students to start taking
                      attendance.
                    </Text>
                  </Card>
                ))}
            </>
          )}
        </>
      )}
    </View>
  );
}
