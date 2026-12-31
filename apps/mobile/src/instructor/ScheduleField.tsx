import { motion,outlined} from "../design";
import { useState } from "react";
import {DatePicker} from "../DatePicker";
import { Pressable, View, Keyboard } from "react-native";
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
import { Options } from "../controls";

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
  const close = () => choose(undefined);
  const current = fromLocal(value);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>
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
          outlined(c.mode),
          { opacity: pressed ? motion.pressedOpacity : 1 },
          !!selection && s.focusedInput,
        ]}
        onPress={() => {
          Keyboard.dismiss();
          if (selection) return close();

          choose(new Date(current || Date.now()));
        }}
      >
        <CalendarDays size={20} color={c.muted} strokeWidth={1.8} />
        <Text style={[s.body, s.fill, { color: value ? c.ink : c.muted }]}>
          {displayTime(current).split(" · ")[0] || "Choose date and time"}
        </Text>
      </Pressable>
      {selection&&<DatePicker withTime title={label+" · "+academicZone} value={localTime(selection.getTime())} apply={value=>{set(value);close()}} close={close}/>}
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
