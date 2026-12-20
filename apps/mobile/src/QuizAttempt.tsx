import { useDialog } from "./Sheet";
import { View } from "react-native";
import { CircleCheck, Circle, Clock } from "lucide-react-native";
import { useContext } from "react";
import { Text } from "../Type";
import { s, palette as c, Art, Row } from "../ui";
import {
  statusOf,
  windowLabel,
  displayTime,
} from "../../../packages/shared/access";
import type { Room, Quiz } from "../../../packages/shared";
import { MaterialLink } from "./MaterialPicker";
import { api, SessionContext } from "./session";
import { Button } from "./controls";

export function QuizAttempt({
  room: r,
  quiz: q,
  step,
  move,
  now,
}: {
  room: Room;
  quiz: Quiz;
  step: number;
  move: (next: number) => void;
  now: number;
}) {
  const notify = useDialog();
  const { busy, run } = useContext(SessionContext)!;
  const item = q.id,
    a = r.attempts.find((x) => x.quiz === item);
  const act = (op: string, id: string, data = {}) =>
    run(() => api.call("rooms/" + r.id + "/" + op, { id, ...data }));
  const note = (text: string) => <Text style={s.note}>{text}</Text>;
  const heading = (text: string) => <Text style={s.heading}>{text}</Text>;
  const button = (
    label: string,
    onPress: () => void,
    primary = true,
    disabled = false,
  ) => <Button {...{ label, onPress, primary }} disabled={disabled || busy} />;
  if (!a)
    return (
      <>
        <View style={[s.group, s.row, { padding: 16 }]}>
          <Art name="exam" />
          <View style={s.fill}>
            {note(r.name)}
            {note(windowLabel(q, now))}
          </View>
        </View>
        {button(
          q.start && q.start > now
            ? "Opens " + displayTime(q.start)
            : q.end > now
              ? "Start · " + q.seconds + " seconds"
              : "Closed",
          () => act("start", item),
          true,
          q.end <= now || !!(q.start && q.start > now),
        )}
      </>
    );
  if (a.score !== undefined)
    return (
      <>
        <View style={[s.group, { padding: 20, gap: 8 }]}>
          <Art name="cap" />
          {heading(a.score + " / " + a.order.length)}
          {note(
            a.score * 100 >= q.pass * a.order.length
              ? "Passed"
              : "Below passing score",
          )}
          {note("Passing threshold · " + q.pass + "%")}
          {r.ledger.some((e) => e.ref === q.id && e.amount > 0) &&
            note("1 merit point earned")}
        </View>
        {note("Submitted")}
      </>
    );
  if (a.until <= now)
    return button("Time is up · Refresh result", () => run(async () => {}));
  if (statusOf(q, now) !== "Available" || !q.questions.length)
    return (
      <>
        {note(windowLabel(q, now))}
        {button("Refresh", () => run(async () => {}))}
      </>
    );
  const i = a.order[step],
    p = q.questions[i],
    left = Math.ceil((a.until - now) / 1000);
  return (
    <>
      {q.file && <MaterialLink room={r.id} item={q} run={run} />}
      <View style={s.row}>
        <Text style={[s.label, s.fill]}>
          Question {step + 1} of {a.order.length}
        </Text>
        <View
          style={[
            s.row,
            {
              backgroundColor: c.selected,
              borderRadius: 20,
              paddingVertical: 6,
              paddingHorizontal: 12,
              gap: 5,
            },
          ]}
        >
          <Clock color={c.pressed} size={16} />
          <Text
            style={[
              s.label,
              { color: c.pressed, fontVariant: ["tabular-nums"] },
            ]}
          >
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </Text>
        </View>
      </View>
      <View style={{ height: 5, backgroundColor: c.line }}>
        <View
          style={{
            height: 5,
            backgroundColor: c.accent,
            width: (((step + 1) * 100) / a.order.length + "%") as `${number}%`,
          }}
        />
      </View>
      <View style={{ gap: 12, marginTop: 16 }}>
        <Text style={[s.heading, { lineHeight: 27 }]}>{p.prompt}</Text>
        <Text accessibilityLiveRegion="polite" style={s.note}>
          {busy ? "Saving…" : Object.keys(a.answers).length + " answers saved"}
        </Text>
        {a.choices[i].map((j, k) => (
          <Row
            answer
            key={j}
            icon={a.answers[i] === j ? CircleCheck : Circle}
            selected={a.answers[i] === j}
            title={String.fromCharCode(65 + k) + ".  " + p.choices[j]}
            open={() =>
              act("answer", item, {
                version: a.version,
                question: i,
                choice: j,
              })
            }
          />
        ))}
      </View>
      <View style={[s.row, { marginTop: "auto" }]}>
        <View style={s.fill}>
          {button("Previous", () => move(step - 1), false, !step)}
        </View>
        <View style={s.fill}>
          {step + 1 < a.order.length
            ? button("Next", () => move(step + 1))
            : button("Submit answers", () =>
                notify(
                  "Submit quiz?",
                  Object.keys(a.answers).length +
                    " of " +
                    a.order.length +
                    " answered",
                  [
                    { text: "Cancel" },
                    {
                      text: "Submit",
                      onPress: () =>
                        act("submit", item, { version: a.version }),
                    },
                  ],
                ),
              )}
        </View>
      </View>
    </>
  );
}
