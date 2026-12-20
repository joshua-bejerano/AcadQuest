import { Text } from "../Type";

import React from "react";
import { TextInput, Pressable, View, RefreshControl } from "react-native";
import { s, palette as c, Segments } from "../ui";
import type { LucideIcon } from "lucide-react-native";

export function Summary({
  values,
  compact = false,
  action,
}: {
  values: Record<string, number>;
  compact?: boolean;
  action?: (label: string) => void;
}) {
  return (
    <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
      {Object.entries(values).map(([label, value]) => (
        <Pressable
          key={label}
          disabled={!action}
          onPress={() => action?.(label)}
          accessibilityRole={action ? "button" : undefined}
          style={({ pressed }) => [
            s.group,
            {
              opacity: pressed ? 0.72 : 1,
              padding: compact ? 8 : 16,
              flexGrow: 1,
              flexBasis: compact ? "21%" : "46%",
              backgroundColor: c.surface,
              gap: 4,
            },
          ]}
        >
          <Text style={s.heading}>{value}</Text>
          <Text style={s.note}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Card({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <View
      style={[
        s.group,
        { padding: 16, gap: 16, borderWidth: 1, borderBottomWidth: 1 },
      ]}
    >
      <Text style={s.label}>{title}</Text>
      {children}
    </View>
  );
}
export function Button({
  label,
  onPress,
  primary = false,
  disabled = false,
  destructive = false,
  icon: Icon,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  icon?: LucideIcon;
}) {
  const color = primary || destructive ? c.onPrimary : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => {
        const fill = primary
          ? pressed
            ? c.pressed
            : c.primary
          : destructive
            ? pressed
              ? c.dangerPressed
              : c.danger
            : undefined;
        return [
          s.button,
          fill && { backgroundColor: fill, borderColor: fill },
          { opacity: disabled ? 0.48 : pressed && !fill ? 0.76 : 1 },
        ];
      }}
    >
      <View style={[s.row, { justifyContent: "center", gap: 8 }]}>
        {Icon && <Icon size={18} strokeWidth={1.8} color={color} />}
        <Text style={[s.label, { color, textAlign: "center" }]}>{label}</Text>
      </View>
    </Pressable>
  );
}
export function Input({
  label,
  value,
  set,
  multi = false,
  issue,
  submitted = false,
  numeric = false,
  maxLength,
  editable = true,
  password,
}: {
  label: string;
  value?: string;
  set: (v: string) => void;
  multi?: boolean;
  issue?: string;
  submitted?: boolean;
  numeric?: boolean;
  maxLength?: number;
  editable?: boolean;
  password?: "current-password" | "new-password";
}) {
  const [touched, touch] = React.useState(false);
  const [focused, focus] = React.useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.note}>{label}</Text>
      <TextInput
        editable={editable}
        secureTextEntry={!!password}
        autoComplete={password}
        autoCapitalize={password ? "none" : undefined}
        autoCorrect={password ? false : undefined}
        accessibilityLabel={label}
        value={value || ""}
        onChangeText={set}
        onFocus={() => focus(true)}
        onBlur={() => {
          focus(false);
          touch(true);
        }}
        keyboardType={numeric ? "decimal-pad" : "default"}
        multiline={multi}
        maxLength={maxLength}
        style={[
          s.input,
          focused && s.focusedInput,
          multi && { minHeight: 104, textAlignVertical: "top" },
          (submitted || touched) &&
            !!issue &&
            !focused && { borderColor: c.danger },
        ]}
      />
      {(submitted || touched) && !!issue && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {issue}
        </Text>
      )}
    </View>
  );
}
export function Options({
  items,
  value,
  set,
}: {
  items: string[];
  value?: string;
  set: (x: string) => void;
}) {
  return <Segments items={items} value={value || ""} onChange={set} />;
}
export type Run = (
  fn: () => Promise<unknown>,
  after?: () => void,
) => Promise<void>;

// Only a pull gesture should move the scroll view to expose its refresh spinner.
export function usePullToRefresh(run: Run) {
  const [refreshing, setRefreshing] = React.useState(false);
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void run(async () => {}).finally(() => setRefreshing(false));
      }}
    />
  );
}
