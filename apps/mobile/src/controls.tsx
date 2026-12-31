import {Reveal} from "./Motion";
import { QuickPress } from "./QuickActions";
import { motion, outlined, layout, radius, typography as t } from "./design";
import { Category } from "./Category";
import { Text } from "../Type";

import React from "react";
import { TextInput, View, RefreshControl } from "react-native";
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
        <QuickPress
          key={label}
          disabled={!action}
          onPress={() => action?.(label)}
          accessibilityRole={action ? "button" : undefined}
          style={({ pressed }) => [
            {
              opacity: pressed ? motion.pressedOpacity : 1,
              borderRadius: radius.media,
              padding: compact ? 8 : 16,
              flexGrow: 1,
              flexBasis: compact ? "21%" : "46%",
              backgroundColor: c.surface,
              gap: 4,
            },
          ]}
        >
          <View style={[s.row, { justifyContent: "space-between",flexWrap:"wrap" }]}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[action ? s.title : s.heading,{flexShrink:1}]}>{value}</Text>
            {action && (
              <View style={{padding:6,borderRadius:radius.field,backgroundColor:c.accent}}>
              <Category
                name={label === "Join requests" ? "Profile" : label}
                size={compact?22:32}
              />
              </View>
            )}
          </View>
          <Text style={[t.caption, { color: c.muted }]}>{label}</Text>
        </QuickPress>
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
    <View style={{ gap: layout.gap, paddingVertical: 4 }}>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      {children}
    </View>
  );
}
export { Button } from "../ui";
export const FormFields = React.createContext<
  ((field: React.ComponentRef<typeof TextInput> | null) => void) | null
>(null);
export function Input({
  label,
  value,
  set,
  kind,
  placeholder,
  accountField = false,
  multi = false,
  issue,
  submitted = false,
  phone = false,
  numeric = false,
  exactText = false,
  maxLength,
  editable = true,
  password,
}: {
  label: string;
  value?: string;
  set: (v: string) => void;
  kind?: "email" | "url";
  placeholder?: string;
  accountField?: boolean;
  multi?: boolean;
  issue?: string;
  submitted?: boolean;
  phone?: boolean;
  numeric?: boolean;
  exactText?: boolean;
  maxLength?: number;
  editable?: boolean;
  password?: "current-password" | "new-password";
}) {
  const [touched, touch] = React.useState(false);
  const inForm = React.useContext(FormFields);
  const input = React.useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, focus] = React.useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        ref={input}
        keyboardAppearance={c.mode}
        selectionColor={c.accent}
        editable={editable}
        secureTextEntry={!!password}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        autoComplete={kind === "email" ? "email" : phone ? "tel" : password}
        autoCapitalize={password || kind || exactText ? "none" : undefined}
        autoCorrect={password || kind || exactText ? false : undefined}
        accessibilityLabel={label}
        value={value || ""}
        onChangeText={set}
        onFocus={() => {
          focus(true);
          inForm?.(input.current);
        }}
        onBlur={() => {
          inForm?.(null);
          focus(false);
          touch(true);
        }}
        keyboardType={
          kind === "email"
            ? "email-address"
            : kind === "url"
              ? "url"
              : phone
                ? "phone-pad"
                : numeric
                  ? "decimal-pad"
                  : "default"
        }
        multiline={multi}
        scrollEnabled={multi ? false : undefined}
        maxLength={maxLength}
        style={[
          s.input,
          {
            backgroundColor: editable ? c.field : c.disabledFill,
            color: editable ? c.ink : c.disabled,
          },
          (!!inForm || accountField) && outlined(c.mode),
          focused &&
            (inForm || accountField ? { borderColor: c.ink } : s.focusedInput),
          multi && { borderRadius: radius.media, minHeight: 104, textAlignVertical: "top" },
          (submitted || touched) &&
            !!issue &&
            !focused && { borderColor: c.danger },
        ]}
      />
      {(submitted || touched) && !!issue && (
        <Reveal><Text accessibilityRole="alert" style={{ color: c.danger }}>
          {issue}
        </Text></Reveal>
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
      tintColor={c.accent}
      colors={[c.primary]}
      progressBackgroundColor={c.paper}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void run(async () => {}).finally(() => setRefreshing(false));
      }}
    />
  );
}
