import { controlRadius } from "../../../packages/shared/design";
import { useState } from "react";
import { Pressable, View, ScrollView } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { FormSheet } from "./Sheet";
import { Button } from "./controls";
import { dateString } from "../../../packages/shared/community";

const pad = (n: number) => String(n).padStart(2, "0");
export function ClockPicker({
  value,
  set,
}: {
  value: string;
  set: (time: string) => void;
}) {
  const parts = value.split(":");
  return (
    <View style={s.row}>
      {["Hour", "Minute"].map((label, i) => (
        <View key={label} style={{ flex: 1, gap: 8 }}>
          <Text style={s.label}>{label}</Text>
          <ScrollView
            nestedScrollEnabled
            style={{ height: 220 }}
            contentOffset={{ x: 0, y: Math.max(0, Number(parts[i]) - 2) * 46 }}
          >
            {Array.from({ length: i ? 60 : 24 }, (_, n) => (
              <Pressable
                accessibilityRole="button"
                key={n}
                accessibilityLabel={label + " " + n}
                accessibilityState={{ selected: parts[i] === pad(n) }}
                onPress={() => {
                  const next = [...parts];
                  next[i] = pad(n);
                  set(next.join(":"));
                }}
                style={{
                  height: 46,
                  justifyContent: "center",
                  alignItems: "center",
                  backgroundColor: parts[i] === pad(n) ? c.selected : c.paper,
                  borderRadius: controlRadius,
                }}
              >
                <Text style={s.label}>{pad(n)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}
export function DatePicker({
  title,
  value,
  apply,
  close,
  max,
  withTime = false,
}: {
  title: string;
  value: string;
  apply: (iso: string) => void;
  close: () => void;
  max?: string;
  withTime?: boolean;
}) {
  const [day, select] = useState(value.slice(0, 10));
  const [time, change] = useState(value.slice(11, 16) || "09:00");
  const [month, move] = useState(() => new Date(day.slice(0, 7) + "-01T12:00"));
  const [page, show] = useState<"date" | "year" | "time">("date");
  const year = month.getFullYear(),
    index = month.getMonth();
  const offset = month.getDay();
  const length = new Date(year, index + 1, 0).getDate();
  const maxYear = max ? Number(max.slice(0, 4)) : 9999;
  const shift = (n: number) => {
    const next = new Date(year, index + n, 1);
    move(
      next.getFullYear() < 1900
        ? new Date(1900, 0, 1)
        : next.getFullYear() > maxYear
          ? new Date(maxYear, 11, 1)
          : next,
    );
  };
  const years = page === "year";
  const selected = day + (withTime ? "T" + time : "");
  return (
    <FormSheet
      footer={
        !years && (
          <Button
            primary
            label={withTime && page === "date" ? "Choose time" : "Apply"}
            onPress={() =>
              withTime && page === "date" ? show("time") : apply(selected)
            }
          />
        )
      }
      title={title}
      close={close}
    >
      {page === "time" ? (
        <ClockPicker value={time} set={change} />
      ) : (
        <>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous"
              disabled={year === 1900 && !index}
              onPress={() => shift(years ? -144 : -1)}
              style={{ padding: 12 }}
            >
              <ChevronLeft color={c.ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => show(years ? "date" : "year")}
              style={{ paddingVertical: 12 }}
            >
              <Text style={s.label}>
                {month.toLocaleDateString(undefined, {
                  month: "long",
                  year: "numeric",
                })}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next"
              disabled={year >= maxYear && (years || index === 11)}
              onPress={() => shift(years ? 144 : 1)}
              style={{ padding: 12 }}
            >
              <ChevronRight color={c.ink} />
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {!years &&
              Array.from("SMTWTFS", (d, i) => (
                <Text
                  key={i}
                  style={[s.note, { width: "14.28%", textAlign: "center" }]}
                >
                  {d}
                </Text>
              ))}
            {Array.from({ length: years ? 12 : length + offset }, (_, i) => {
              const number = years ? year - 5 + i : i - offset + 1;
              const iso = years
                ? String(number)
                : dateString(new Date(year, index, number, 12));
              const active = years ? year === number : day === iso;
              const disabled = years
                ? number < 1900 || number > maxYear
                : !!max && iso > max;
              if (!years && number < 1)
                return <View key={i} style={{ width: "14.28%" }} />;
              return (
                <Pressable
                  key={i}
                  accessibilityLabel={iso}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, disabled }}
                  disabled={disabled}
                  onPress={() => {
                    if (years) {
                      move(new Date(number, index, 1));
                      show("date");
                    } else select(iso);
                  }}
                  style={({ pressed }) => ({
                    width: years ? "33.33%" : "14.28%",
                    minHeight: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: controlRadius,
                    opacity: disabled ? 0.35 : 1,
                    backgroundColor:
                      active || pressed ? c.selected : "transparent",
                  })}
                >
                  <Text style={s.body}>{number}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      <Text style={s.note}>{selected.replace("T", " · ")}</Text>
      {page !== "date" && (
        <Button label="Back to date" onPress={() => show("date")} />
      )}
    </FormSheet>
  );
}
