import { useState } from "react";
import { Text } from "./Type";
import { SvgXml } from "react-native-svg";
import {
  ActivityIndicator,
  ScrollView,
  View,
  Pressable,
  StyleSheet,
} from "react-native";
import { illustration } from "../../packages/shared/illustrations";
import {
  CircleCheck,
  ChevronRight,
  type LucideIcon,
  CircleAlert,
  Laptop,
  Layers,
  Database,
  Code,
  BookOpen,
} from "lucide-react-native";
import { mark } from "../../packages/shared/brand";
import {
  darkColors,
  sizes as d,
  type Appearance,
} from "../../packages/shared/design";
import { palette as c, updatePalette } from "./palette";
export { palette } from "./palette";
import type { Room } from "../../packages/shared";

export function applyTheme(
  appearance: Appearance,
  system: "light" | "dark" | "unspecified",
) {
  updatePalette(appearance, system);
  s = createStyles();
}

const art = {
  books: "Lessons",
  laptop: "Materials",
  exam: "Quizzes",
  notebook: "Activities",
  merit: "Achievements",
  gift: "Rewards",
  cap: "Grades",
  school: "Classes",
  empty: "Calendar",
  students: "Students",
} as const;
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <SvgXml
      xml={c.canvas === darkColors.canvas ? mark.dark : mark.light}
      width={size}
      height={size}
    />
  );
}

export function Art({
  name,
  size = 48,
}: {
  name: keyof typeof art;
  size?: number;
}) {
  return <SvgXml xml={illustration(art[name])} width={size} height={size} />;
}
export function Skeleton({
  inline = false,
  label = "Preparing AcadQuest…",
}: {
  inline?: boolean;
  label?: string;
}) {
  const block = (width: `${number}%`, height: number) => (
    <View
      style={{
        width,
        height,
        borderRadius: 8,
        backgroundColor: c.line,
      }}
    />
  );
  if (inline)
    return (
      <View accessibilityLabel="Loading" style={{ gap: 14, paddingVertical: 8 }}>
        {[0, 1, 2].map((x) => (
          <View key={x} style={[s.row, { gap: 12 }]}>
            <View
              style={{
                height: 40,
                width: 40,
                borderRadius: d.controlRadius,
                backgroundColor: c.line,
              }}
            />
            <View style={[s.fill, { gap: 7 }]}>
              {block("72%", 12)}
              {block("44%", 9)}
            </View>
          </View>
        ))}
      </View>
    );
  return (
    <View
      accessibilityLabel={label}
      style={{
        flex: 1,
        justifyContent: "center",
        backgroundColor: c.canvas,
        padding: d.gutter,
      }}
    >
      <View
        style={{
          width: "100%",
          maxWidth: d.nativePageWidth,
          alignSelf: "center",
          gap: 20,
          padding: 22,
          borderRadius: d.cardRadius,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
          backgroundColor: c.paper,
        }}
      >
        <View style={[s.row, { gap: 10 }]}>
          <BrandMark size={34} />
          <Text style={s.heading}>AcadQuest</Text>
        </View>
        <View style={{ gap: 12 }}>
          {block("48%", 16)}
          {block("72%", 10)}
        </View>
        <View style={[s.row, { gap: 8 }]}>
          {[0, 1, 2].map((x) => (
            <View
              key={x}
              style={{
                flex: 1,
                height: 52,
                borderRadius: 12,
                backgroundColor: c.surface,
              }}
            />
          ))}
        </View>
        <View style={{ gap: 9 }}>
          {block("100%", 10)}
          {block("86%", 10)}
          {block("94%", 10)}
        </View>
        <View style={[s.row, { justifyContent: "center", gap: 10 }]}>
          <ActivityIndicator size="small" color={c.primary} />
          <Text accessibilityLiveRegion="polite" style={s.note}>
            {label}
          </Text>
        </View>
      </View>
    </View>
  );
}

export const pageFrame = {
  paddingHorizontal: d.gutter,
  maxWidth: d.nativePageWidth,
  width: "100%",
  alignSelf: "center",
} as const;

function createStyles() {
  return StyleSheet.create({
    fill: { flex: 1 },
    page: {
      ...pageFrame,
      paddingBottom: 24,
      gap: 20,
    },
    title: {
      fontWeight: "700",
      fontSize: d.title,
      color: c.ink,
      letterSpacing: -0.8,
    },
    heading: {
      fontSize: d.section,
      fontWeight: "600",
      color: c.ink,
      lineHeight: 28,
      letterSpacing: -0.4,
    },
    body: { fontSize: d.body, color: c.ink, lineHeight: 24 },
    label: {
      fontSize: d.body,
      lineHeight: 22,
      fontWeight: "600",
      color: c.ink,
    },
    note: { fontSize: d.detail, color: c.muted, lineHeight: 20 },
    row: { flexDirection: "row", alignItems: "center", gap: d.rowGap },
    group: {
      borderColor: c.line,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderRadius: d.cardRadius,
      backgroundColor: c.paper,
      overflow: "hidden",
    },
    focusedInput: {
      borderColor: c.ink,
      outlineColor: c.ink,
      outlineWidth: 1,
      outlineOffset: -2,
    },
    input: {
      fontFamily: "Figtree_400Regular",
      borderWidth: 1,
      borderColor: c.strong,
      backgroundColor: "transparent",
      color: c.ink,
      padding: d.rowGap,
      borderRadius: d.controlRadius,
      fontSize: d.body,
      minHeight: d.touch,
    },
    button: {
      minHeight: d.touch,
      paddingHorizontal: d.buttonPadding,
      paddingVertical: 10,
      backgroundColor: "transparent",
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: d.controlRadius,
    },
  });
}
export let s = createStyles();
export function Button({
  label,
  onPress,
  primary = false,
  disabled = false,
  loading = false,
  destructive = false,
  icon: Icon,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  destructive?: boolean;
  icon?: LucideIcon;
}) {
  const [focused, focus] = useState(false);
  const inactive = disabled || loading;
  const color = primary || destructive ? c.onPrimary : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onFocus={() => focus(true)}
      onBlur={() => focus(false)}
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
          fill
            ? { backgroundColor: fill, borderColor: fill }
            : pressed && { backgroundColor: c.selected },
          focused && {
            outlineWidth: 2,
            outlineColor: c.primary,
            outlineOffset: 2,
          },
          inactive && { opacity: 0.55 },
        ];
      }}
    >
      <View style={[s.row, { justifyContent: "center", gap: d.buttonGap }]}>
        {loading ? (
          <View
            style={{
              width: d.buttonIcon,
              height: d.buttonIcon,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ActivityIndicator size="small" color={color} />
          </View>
        ) : (
          Icon && <Icon size={d.buttonIcon} strokeWidth={1.8} color={color} />
        )}
        <Text
          style={[
            s.label,
            {
              color,
              flexShrink: 1,
              fontSize: d.detail,
              lineHeight: 20,
              textAlign: "center",
            },
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

export function Row({
  icon: Icon,
  art: category,
  title,
  detail,
  description,
  open,
  selected = false,
  answer = false,
}: {
  icon?: LucideIcon;
  art?: keyof typeof art;
  title: string;
  detail?: string;
  description?: string;
  open?: () => void;
  selected?: boolean;
  answer?: boolean;
}) {
  return (
    <Pressable
      disabled={!open}
      accessibilityRole={answer ? "radio" : open ? "button" : undefined}
      accessibilityState={answer ? { checked: selected } : undefined}
      onPress={open}
      style={({ pressed }) => [
        s.row,
        {
          paddingHorizontal: d.rowGap,
          paddingVertical: d.gap,
          minHeight: 56,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: c.line,
          backgroundColor: selected ? c.selected : "transparent",
          opacity: pressed ? 0.78 : 1,
        },
        answer && {
          borderWidth: 1,
          borderBottomWidth: 1,
          borderRadius: 14,
          borderColor: selected ? c.accent : c.line,
        },
      ]}
    >
      {category ? (
        <Art name={category} size={28} />
      ) : (
        Icon && (
          <Icon
            color={
              selected ? c.pressed : Icon === CircleCheck ? c.success : c.muted
            }
            size={d.icon}
            strokeWidth={1.7}
          />
        )
      )}
      <View style={s.fill}>
        <Text style={s.label} numberOfLines={answer ? undefined : 2}>
          {title}
        </Text>
        {detail && <Text style={s.note}>{detail}</Text>}
        {!!description && (
          <Text style={s.note} numberOfLines={2}>
            {description}
          </Text>
        )}
      </View>
      {open && !answer && <ChevronRight color={c.tertiary} size={17} />}
    </Pressable>
  );
}
export function Segments({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8 }}
    >
      {items.map((x) => (
        <Pressable
          key={x}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === x }}
          onPress={() => onChange(x)}
          style={({ pressed }) => ({
            minHeight: d.control,
            justifyContent: "center",
            paddingHorizontal: 16,
            borderWidth: 1,
            borderRadius: 24,
            borderColor: value === x ? c.primary : c.border,
            backgroundColor: "transparent",
            opacity: pressed ? 0.76 : 1,
          })}
        >
          <Text
            style={[
              s.label,
              {
                fontSize: 14,
                color: value === x ? c.primary : c.ink,
              },
            ]}
          >
            {x}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function Subject({ name, size = 46 }: { name: string; size?: number }) {
  const Icon = /database|data management/i.test(name)
    ? Database
    : /development|web/i.test(name)
      ? Code
      : /program|computer/i.test(name)
        ? Laptop
        : /system/i.test(name)
          ? Layers
          : BookOpen;
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        backgroundColor: size >= 40 ? c.selected : "transparent",
        borderRadius: d.cardRadius,
      }}
    >
      <Icon
        strokeWidth={1.6}
        size={size >= 40 ? size * 0.56 : 22}
        color={size >= 40 ? c.primary : c.muted}
      />
    </View>
  );
}
export function Progress({ value }: { value: number }) {
  return (
    <View style={s.row}>
      <View
        style={{
          flex: 1,
          height: 6,
          borderRadius: 6,
          overflow: "hidden",
          backgroundColor: c.line,
        }}
      >
        <View
          style={{
            width: (value + "%") as `${number}%`,
            backgroundColor: c.accent,
            height: 6,
            borderRadius: 6,
          }}
        />
      </View>
      <Text style={s.note}>{value}%</Text>
    </View>
  );
}
export function GradeLine({ room, open }: { room: Room; open: () => void }) {
  const graded =
    room.attempts.filter((a) => a.score !== undefined).length +
    room.tasks.filter((t) => t.work[0]?.grade !== undefined).length;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={[s.group, s.row, { padding: 16, gap: 16 }]}
    >
      <Subject name={room.name} size={26} />
      <View style={s.fill}>
        <Text style={s.label} numberOfLines={1}>
          {room.name}
        </Text>
        {graded ? (
          <Text style={s.note}>
            {graded} graded {graded === 1 ? "item" : "items"}
          </Text>
        ) : (
          <Text style={s.note}>No grades yet</Text>
        )}
      </View>
      <ChevronRight size={18} color={c.muted} />
    </Pressable>
  );
}
export function RewardLine({
  title,
  cost,
  eligible,
  open,
}: {
  title: string;
  cost: number;
  eligible: boolean;
  open: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [
        s.row,
        { paddingVertical: 16, gap: d.gap, opacity: pressed ? 0.68 : 1 },
      ]}
    >
      <View
        style={{
          backgroundColor: c.surface,
          padding: d.rowGap,
          borderRadius: d.cardRadius,
        }}
      >
        <Art name="gift" size={78} />
      </View>
      <View style={[s.fill, { gap: 4 }]}>
        <Text style={s.label} numberOfLines={2}>
          {title}
        </Text>
        <Text style={s.body}>
          {cost} {cost === 1 ? "point" : "points"}
        </Text>
        <Text style={[s.note, { color: eligible ? c.positive : c.muted }]}>
          {eligible ? "Available to request" : "Insufficient balance"}
        </Text>
      </View>
      <ChevronRight color={c.muted} size={18} />
    </Pressable>
  );
}
export function StatePanel({
  error,
  empty,
  retry,
}: {
  error?: string;
  empty?: [LucideIcon, string, string];
  retry: () => void;
}) {
  const [Symbol, title, explanation] = empty || [
    CircleAlert,
    "Something went wrong",
    error,
  ];
  return (
    <View
      style={{
        padding: 24,
        gap: d.rowGap,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Symbol color={error ? c.danger : c.muted} strokeWidth={1.4} size={48} />
      <Text accessibilityRole={error ? "alert" : "header"} style={s.label}>
        {title}
      </Text>
      {explanation && (
        <Text style={[s.note, { textAlign: "center" }]}>{explanation}</Text>
      )}
      <Button label={error ? "Try Again" : "Refresh"} onPress={retry} />
    </View>
  );
}
