import { darkColors } from "../../../../packages/shared/design";
import { useState } from "react";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Platform, Pressable, View, Keyboard } from "react-native";
import { CalendarDays, ChevronDown, ChevronUp } from "lucide-react-native";
import { Text } from "../../Type";
import { palette as c, s } from "../../ui";
import {
  academicZone,
  displayTime,
  fromLocal,
  localTime,
} from "../../../../packages/shared/access";
import { academicPeriods } from "../../../../packages/shared/recordFields";
import { Button, Options } from "../controls";

export function ScheduleField({
  label,
  value,
  set,
  issue,
  required = false,
}: {
  label: string;
  value: string;
  set: (value: string) => void;
  issue?: string;
  required?: boolean;
}) {
  const [selection, choose] = useState<Date>();
  const [mode, change] = useState<"date" | "time">("date");
  const android = Platform.OS === "android";
  const close = () => choose(undefined);
  const commit = (date: Date) => {
    set(localTime(date.getTime()));
    close();
  };
  const current = fromLocal(value);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.note}>
        {label}
        {required ? " *" : " (optional)"}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: displayTime(current) || "Not set" }}
        accessibilityState={{ expanded: !!selection }}
        style={({ pressed }) => [
          s.input,
          s.row,
          { borderColor: c.border, opacity: pressed ? 0.76 : 1 },
          !!selection && s.focusedInput,
        ]}
        onPress={() => {
          Keyboard.dismiss();
          if (selection) return close();
          change("date");
          choose(new Date(current || Date.now()));
        }}
      >
        <CalendarDays size={20} color={c.muted} strokeWidth={1.8} />
        <Text style={[s.body, s.fill, { color: value ? c.ink : c.muted }]}>
          {displayTime(current).split(" · ")[0] || "Choose date and time"}
        </Text>
      </Pressable>
      {selection && (
        <>
          {!android && (
            <Options
              items={["Date", "Time"]}
              value={mode === "date" ? "Date" : "Time"}
              set={(x) => change(x === "Date" ? "date" : "time")}
            />
          )}
          <DateTimePicker
            key={mode}
            mode={mode}
            value={selection}
            timeZoneName={academicZone}
            display={android ? "default" : "spinner"}
            style={{ width: "100%" }}
            themeVariant={c.canvas === darkColors.canvas ? "dark" : "light"}
            onDismiss={close}
            onValueChange={(_, date) => {
              if (android && mode === "time") return commit(date);
              choose(date);
              if (android) change("time");
            }}
          />
          {!android && (
            <>
              <Text style={s.note}>{displayTime(selection.getTime())}</Text>
              <View style={s.row}>
                <View style={s.fill}>
                  <Button label="Cancel" onPress={close} />
                </View>
                <View style={s.fill}>
                  <Button
                    primary
                    label={mode === "date" ? "Next" : "Confirm"}
                    onPress={() =>
                      mode === "date" ? change("time") : commit(selection)
                    }
                  />
                </View>
              </View>
            </>
          )}
        </>
      )}
      {!!value && !required && !selection && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Clear " + label}
          onPress={() => set("")}
          style={{
            alignSelf: "flex-start",
            minHeight: 44,
            justifyContent: "center",
          }}
        >
          <Text
            style={[s.label, { fontSize: 14, textDecorationLine: "underline" }]}
          >
            Clear
          </Text>
        </Pressable>
      )}
      {!!issue && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {issue}
        </Text>
      )}
    </View>
  );
}

export function AcademicPeriod({
  field,
  label,
  value,
  set,
}: {
  field: "year" | "semester";
  label: string;
  value: string;
  set: (v: string) => void;
}) {
  const [open, toggle] = useState(false);
  const Caret = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.note}>{label} (optional)</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value || "None" }}
        accessibilityState={{ expanded: open }}
        style={[
          s.input,
          s.row,
          { borderColor: c.border },
          open && s.focusedInput,
        ]}
        onPress={() => {
          Keyboard.dismiss();
          toggle(!open);
        }}
      >
        <Text style={[s.body, s.fill]}>{value || "None"}</Text>
        <Caret size={20} color={c.muted} />
      </Pressable>
      {open && (
        <Options
          items={["None", ...academicPeriods(field, value)]}
          value={value || "None"}
          set={(x) => {
            set(x === "None" ? "" : x);
            toggle(false);
          }}
        />
      )}
    </View>
  );
}
