import { sizes } from "../../../packages/shared/design";
import { Text } from "../Type";

import React from "react";
import { TextInput, Pressable, View, RefreshControl } from "react-native";
import { s, palette as c, Segments } from "../ui";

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
    <View style={{ gap: sizes.gap, paddingVertical: 4 }}>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      {children}
    </View>
  );
}
export { Button } from "../ui";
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
