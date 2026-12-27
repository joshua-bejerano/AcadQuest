import { QuickPress, type QuickAction } from "./src/QuickActions";
import { useContext, useState, useRef, useEffect } from "react";
import { Text } from "./Type";
import { Wordmark } from "./src/Brand";
export { BrandMark, Wordmark } from "./src/Brand";
import {
  ActivityIndicator,
  ScrollView,
  View,
  Pressable,
  StyleSheet,
} from "react-native";
import { Category, Clay, type Illustration } from "./src/Category";
import { subject, tint } from "./src/Illustrations";
import {
  layout,
  radius,
  typography,
  symbols,
  communityColors,
} from "./src/design";
import {
  CircleCheck,
  ChevronRight,
  type LucideIcon,
  CircleAlert,
} from "lucide-react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { sizes as d, type Appearance } from "../../packages/shared/design";
import { palette as c, ThemeMode, updatePalette } from "./palette";
export { palette } from "./palette";
import type { Room } from "../../packages/shared";

export function applyTheme(
  appearance: Appearance,
  system: "light" | "dark" | "unspecified",
) {
  updatePalette(appearance, system);
  s = createStyles();
}

type ArtName = Illustration | "empty" | "exam" | "merit" | "attendance";
const aliases = {
  empty: "folder",
  exam: "quiz",
  merit: "coin",
  attendance: "calendar",
} as const;
export function Art({ name, size = 48 }: { name: ArtName; size?: number }) {
  return (
    <Clay
      name={
        name in aliases
          ? aliases[name as keyof typeof aliases]
          : (name as Illustration)
      }
      size={size}
    />
  );
}
export function Skeleton({
  inline = false,
  label = "Preparing AcadQuest…",
}: {
  inline?: boolean;
  label?: string;
}) {
  const insets = useSafeAreaInsets();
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
      <View
        accessibilityLabel="Loading"
        style={{ gap: 14, paddingVertical: 8 }}
      >
        {[0, 1, 2].map((x) => (
          <View key={x} style={[s.row, { gap: 12 }]}>
            <View
              style={{
                height: 40,
                width: 40,
                borderRadius: radius.field,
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
        paddingTop: Math.max(d.gutter, insets.top),
        paddingBottom: Math.max(d.gutter, insets.bottom),
        paddingLeft: Math.max(d.gutter, insets.left),
        paddingRight: Math.max(d.gutter, insets.right),
      }}
    >
      <View
        style={{
          alignItems: "center",
          gap: 18,
        }}
      >
        <View style={[s.row, { gap: 10, marginBottom: 8 }]}>
          <Wordmark />
        </View>
        <ActivityIndicator size="small" color={c.accent} />
        <Text accessibilityLiveRegion="polite" style={s.note}>
          {label}
        </Text>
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
      gap: layout.inset,
    },
    title: { ...typography.title, color: c.ink },
    heading: { ...typography.heading, color: c.ink },
    body: { ...typography.body, color: c.ink },
    label: { ...typography.label, color: c.ink },
    note: { fontSize: 14, lineHeight: 20, color: c.muted },
    row: { flexDirection: "row", alignItems: "center", gap: d.rowGap },
    group: {
      borderRadius: radius.media,
      backgroundColor: c.paper,
    },
    focusedInput: {
      borderColor: c.accent,
      outlineColor: c.accent,
      outlineWidth: 1,
      outlineOffset: -2,
    },
    input: {
      fontFamily: "Figtree_400Regular",
      outlineStyle: "solid",
      outlineWidth: 0,
      borderWidth: 1,
      borderColor: c.strong,
      backgroundColor: "transparent",
      color: c.ink,
      padding: d.rowGap,
      borderRadius: radius.field,
      fontSize: d.body,
      minHeight: layout.field,
    },
    button: {
      minHeight: layout.button,
      paddingHorizontal: d.buttonPadding,
      paddingVertical: 10,
      backgroundColor: c.paper,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.field,
    },
  });
}
export let s = createStyles();
export function Button({
  label,
  onPress,
  pill = false,
  secondary = false,
  primary = false,
  disabled = false,
  loading = false,
  destructive = false,
  icon: Icon,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  pill?: boolean;
  secondary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  destructive?: boolean;
  icon?: LucideIcon;
}) {
  useContext(ThemeMode);
  const [focused, focus] = useState(false);
  const inactive = disabled || loading;
  const color =
    disabled && !loading
      ? c.disabled
      : primary || destructive
        ? c.onPrimary
        : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onFocus={() => focus(true)}
      onBlur={() => focus(false)}
      onPress={onPress}
      style={({ pressed }) => {
        const fill =
          disabled && !loading
            ? c.disabledFill
            : destructive
              ? pressed
                ? c.dangerPressed
                : c.destructive
              : primary
                ? pressed
                  ? c.pressed
                  : c.primary
                : pressed
                  ? c.selected
                  : secondary
                    ? communityColors[c.mode].secondary
                    : undefined;
        return [
          s.button,
          pill && { borderRadius: radius.pill },
          fill ? { backgroundColor: fill, borderColor: fill } : undefined,
          focused && {
            outlineWidth: 2,
            outlineColor: c.accent,
            outlineOffset: 2,
          },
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
          Icon && (
            <Icon
              size={symbols.control}
              strokeWidth={symbols.stroke}
              color={color}
            />
          )
        )}
        <Text
          style={[
            s.label,
            {
              color,
              flexShrink: 1,
              fontSize: d.body,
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
  leading,
  eyebrow,
  title,
  detail,
  description,
  open,
  selected = false,
  answer = false,
  actions,
}: {
  icon?: LucideIcon;
  art?: ArtName;
  leading?: React.ReactNode;
  eyebrow?: string;
  title: string;
  detail?: string;
  description?: string;
  open?: () => void;
  selected?: boolean;
  answer?: boolean;
  actions?: QuickAction[];
}) {
  const Target = answer ? Pressable : QuickPress;
  return (
    <Target
      {...(!answer && { actions })}
      disabled={!open}
      accessibilityRole={answer ? "radio" : open ? "button" : undefined}
      accessibilityState={answer ? { checked: selected } : undefined}
      onPress={open}
      style={({ pressed }) => [
        s.row,
        {
          paddingHorizontal: answer ? d.rowGap : 0,
          paddingVertical: d.gap,
          minHeight: 56,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: c.line,
          backgroundColor: selected
            ? c.selected
            : pressed
              ? c.surface
              : "transparent",
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        answer && {
          borderWidth: 1,
          borderBottomWidth: 1,
          borderRadius: 14,
          borderColor: selected ? c.accent : c.border,
        },
      ]}
    >
      {leading ??
        (category ? (
          <Art name={category} size={40} />
        ) : (
          Icon && (
            <Icon
              color={
                selected ? c.accent : Icon === CircleCheck ? c.success : c.muted
              }
              size={d.icon}
              strokeWidth={symbols.stroke}
            />
          )
        ))}
      <View style={s.fill}>
        {!!eyebrow && (
          <Text
            style={[typography.caption, { color: c.accent, fontWeight: "600" }]}
          >
            {eyebrow}
          </Text>
        )}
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
    </Target>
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
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef(new Map<string, { x: number; width: number }>());
  const viewport = useRef(0);
  function reveal(label: string) {
    const item = positions.current.get(label);
    if (item && viewport.current)
      scroller.current?.scrollTo({
        x: Math.max(0, item.x - (viewport.current - item.width) / 2),
        animated: false,
      });
  }
  useEffect(() => reveal(value), [value]);
  return (
    <ScrollView
      ref={scroller}
      onLayout={(event) => {
        viewport.current = event.nativeEvent.layout.width;
        reveal(value);
      }}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8 }}
    >
      {items.map((x) => (
        <Pressable
          key={x}
          onLayout={(event) => {
            positions.current.set(x, event.nativeEvent.layout);
            if (x === value) reveal(x);
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === x }}
          onPress={() => onChange(x)}
          style={({ pressed }) => ({
            minHeight: d.control,
            justifyContent: "center",
            paddingHorizontal: 16,
            borderWidth: 1,
            borderRadius: radius.pill,
            borderColor: value === x ? c.accent : c.border,
            backgroundColor:
              value === x || pressed ? c.selected : "transparent",
          })}
        >
          <Text
            style={[
              s.label,
              {
                fontSize: 14,
                color: value === x ? c.accent : c.ink,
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
  return <Clay name={subject(name)} size={size} />;
}
export function Progress({ value }: { value: number }) {
  return (
    <View style={s.row}>
      <View
        style={{
          flex: 1,
          height: 4,
          borderRadius: 6,
          overflow: "hidden",
          backgroundColor: c.line,
        }}
      >
        <View
          style={{
            width: (value + "%") as `${number}%`,
            backgroundColor: c.accent,
            height: 4,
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
    <QuickPress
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
    </QuickPress>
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
    <QuickPress
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [
        s.row,
        {
          paddingVertical: 16,
          gap: d.gap,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View
        style={{
          backgroundColor: tint("peach"),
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
    </QuickPress>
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
      {empty ? (
        <Category name={title} size={76} />
      ) : (
        <Symbol color={c.danger} strokeWidth={1.4} size={48} />
      )}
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
