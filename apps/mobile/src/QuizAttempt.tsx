import { surfaceRadius } from "../../../packages/shared/design";
import { DetailCover } from "./Details";
import { confirmTask } from "../../../packages/shared/processing";
import { View } from "react-native";
import { CircleCheck, Circle, Clock } from "lucide-react-native";
import { useContext, useState } from "react";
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
import { Button, Input } from "./controls";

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
  const [draft, write] = useState<string>();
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
        <DetailCover title={q.title} kind="quiz" subtitle={r.name} />
        <View style={[s.group, s.row, { padding: 16 }]}>
          <Art name="exam" />
          <View style={s.fill}>
            {heading(q.type || "Quiz")}
            {note(windowLabel(q, now))}
          </View>
        </View>
        {statusOf(q, now) !== "Available" &&
          note("Closes " + displayTime(q.end))}
      </>
    );
  if (a.score !== undefined)
    return (
      <>
        <View style={[s.group, { alignItems: "center", padding: 24, gap: 10 }]}>
          <Art
            name={
              a.score * 100 >= q.pass * (a.possible??a.order.length) ? "trophy" : "target"
            }
            size={86}
          />
          <Text style={s.title}>{a.score + " / " + (a.possible??a.order.length)}</Text>
          {note(
            a.score * 100 >= q.pass * (a.possible??a.order.length)
              ? "Passed"
              : "Below passing score",
          )}
          {note("Passing threshold · " + q.pass + "%")}
          {r.ledger.some((e) => e.ref === q.id && e.amount > 0) &&
            note("1 merit point earned")}
          {note("Submitted")}
          {a.review?.map((x, i) => (
            <View key={i}>
              <Text style={s.label}>
                {x.prompt} · {x.correct ? "Correct" : x.earned>0 ? "Partial credit" : "Incorrect"}
              </Text>
              {note("Your answer · " + (x.response || "Unanswered"))}
              {note("Accepted · " + x.expected)}{note(x.earned+" / "+x.points+" "+(x.feedback||""))}
            </View>
          ))}
        </View>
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
    value = draft ?? String(a.answers[i] ?? ""),
    unsaved = !!p.kind && value !== String(a.answers[i] ?? ""),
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
              borderRadius: surfaceRadius,
              paddingVertical: 6,
              paddingHorizontal: 12,
              gap: 5,
            },
          ]}
        >
          <Clock color={c.accent} size={16} />
          <Text
            style={[
              s.label,
              { color: c.accent, fontVariant: ["tabular-nums"] },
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
        {p.kind && (
          <>
            {note((p.points??1)+" pt · "+(p.caseSensitive?"Match case":"Case insensitive"))}
            <Input
              label="Your answer" exactText
              value={value}
              editable={!busy}
              set={write}
              maxLength={500}
            />
            {button(
              "Save answer",
              () => {
                write(value.trim());
                void act("answer", item, {
                  answer: value.trim(),
                  version: a.version,
                  question: i,
                });
              },
              true,
              !unsaved || !value.trim(),
            )}
            {unsaved && button("Discard edit", () => write(undefined), false)}
          </>
        )}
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
          {button(
            "Previous",
            () => {
              write(undefined);
              move(step - 1);
            },
            false,
            !step || unsaved,
          )}
        </View>
        <View style={s.fill}>
          {step + 1 < a.order.length
            ? button(
                "Next",
                () => {
                  write(undefined);
                  move(step + 1);
                },
                true,
                unsaved,
              )
            : button(
                "Submit answers",
                async () => {
                  if (
                    await confirmTask(
                      "submit",
                      "Submit quiz?",
                      "Submit",
                      Object.keys(a.answers).length +
                        " of " +
                        a.order.length +
                        " answered",
                    )
                  )
                    act("submit", item, { version: a.version });
                },
                true,
                unsaved,
              )}
        </View>
      </View>
    </>
  );
}
