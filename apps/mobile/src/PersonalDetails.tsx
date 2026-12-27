import { useContext, useState } from "react";
import { Keyboard, Platform, Pressable, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { CalendarDays, ChevronDown, X } from "lucide-react-native";
import {
  genders,
  validPhone,
  dateString,
  type PersonalDetails,
} from "../../../packages/shared/community";
import { Button, Input } from "./controls";
import { useActionSheet } from "./QuickActions";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { ThemeMode } from "../palette";
import { communityColors, outlined } from "./design";

export function phoneIssue(details: PersonalDetails) {
  return details.contactNumber?.trim() &&
    !validPhone(details.contactNumber.trim())
    ? "Enter 7 to 15 digits, with an optional country code."
    : "";
}
export function PersonalFields({
  value,
  set,
  submitted,
}: {
  value: PersonalDetails;
  set: (value: PersonalDetails) => void;
  submitted: boolean;
}) {
  const colors = communityColors[useContext(ThemeMode)];
  const { sheet, show } = useActionSheet();
  const [date, select] = useState<Date>();
  const birthday = value.birthday
    ? new Date(value.birthday + "T12:00:00")
    : undefined;
  function commit(day: Date) {
    set({ ...value, birthday: dateString(day) });
    select(undefined);
  }
  const android = Platform.OS === "android";
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4, marginTop: 8 }}>
        <Text style={s.heading}>Personal information</Text>
        <Text style={[s.note, { color: colors.muted }]}>
          These details are optional and private by default. Choose what to
          share in Privacy.
        </Text>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={s.label}>Birthday</Text>
        <View style={[s.row, s.input, outlined(c.mode)]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose birthday"
            style={[s.row, s.fill, { minHeight: 32 }]}
            onPress={() => {
              Keyboard.dismiss();
              select(birthday ?? new Date(2000, 0, 1));
            }}
          >
            <CalendarDays size={20} color={colors.muted} />
            <Text style={[s.body, !birthday && { color: colors.muted }]}>
              {birthday?.toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              }) ?? "Choose a date"}
            </Text>
          </Pressable>
          {birthday && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear birthday"
              hitSlop={12}
              onPress={() => {
                set({ ...value, birthday: "" });
                select(undefined);
              }}
            >
              <X size={18} color={c.ink} />
            </Pressable>
          )}
        </View>
        {date && (
          <>
            <DateTimePicker
              mode="date"
              minimumDate={new Date(1900, 0, 1)}
              maximumDate={new Date()}
              value={date}
              display={android ? "default" : "spinner"}
              themeVariant={c.mode}
              style={{ width: "100%" }}
              onDismiss={() => select(undefined)}
              onValueChange={(_, day) => (android ? commit(day) : select(day))}
            />
            {!android && (
              <View style={s.row}>
                <View style={s.fill}>
                  <Button label="Cancel" onPress={() => select(undefined)} />
                </View>
                <View style={s.fill}>
                  <Button primary label="Done" onPress={() => commit(date)} />
                </View>
              </View>
            )}
          </>
        )}
      </View>
      <View style={{ gap: 8 }}>
        <Text style={s.label}>Gender</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gender"
          accessibilityValue={{ text: value.gender || "Not set" }}
          style={[s.input, s.row, outlined(c.mode)]}
          onPress={() =>
            show([
              ...genders.map((gender) => ({
                label: gender,
                run: () => set({ ...value, gender }),
              })),
              ...(value.gender
                ? [
                    {
                      label: "Clear selection",
                      run: () => set({ ...value, gender: "" }),
                    },
                  ]
                : []),
            ])
          }
        >
          <Text
            style={[s.body, s.fill, !value.gender && { color: colors.muted }]}
          >
            {value.gender || "Select gender"}
          </Text>
          <ChevronDown color={c.ink} size={20} />
        </Pressable>
      </View>
      <Input
        accountField
        label="Address"
        maxLength={300}
        value={value.address}
        set={(address) => set({ ...value, address })}
      />
      <Input
        accountField
        label="Contact number"
        phone
        maxLength={32}
        value={value.contactNumber}
        set={(contactNumber) => set({ ...value, contactNumber })}
        issue={phoneIssue(value)}
        submitted={submitted}
      />
      {sheet}
    </View>
  );
}
