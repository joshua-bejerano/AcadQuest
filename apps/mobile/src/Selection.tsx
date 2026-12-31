import { useContext, useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { Check, ChevronDown, SlidersHorizontal } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { Text } from "../Type";
import { palette as c, ThemeMode } from "../palette";
import { ReduceMotion } from "./Overlay";
import { Sheet } from "./Sheet";
import { communityColors, motion, layout, radius } from "./design";
import type { Room } from "../../../packages/shared/index";

export function useSlide(value: number) {
  const reduced = useContext(ReduceMotion);
  const offset = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    const slide = Animated.timing(offset, {
      toValue: value,
      duration: reduced ? 0 : motion.panelMs,
      useNativeDriver: true,
    });
    slide.start();
    return () => slide.stop();
  }, [value, reduced, offset]);
  return offset;
}
type Options = {
  items: string[];
  value: string;
  onChange: (value: string) => void;
};
export function Segmented({ items, value, onChange }: Options) {
  const { fontScale } = useWindowDimensions();
  const [width, measure] = useState(0);
  const unit = Math.max(0, width - 8) / items.length;
  const index = items.indexOf(value);
  const offset = useSlide(Math.max(0, index));
  const rail =
    width > 0 &&
    items.some((label) => label.length * 8.5 * fontScale + 16 > unit);
  return (
    <View onLayout={(e) => measure(e.nativeEvent.layout.width)}>
      {rail ? (
        <Pills items={items} value={value} onChange={onChange} />
      ) : (
        <View
          style={{
            backgroundColor: c.group,
            borderRadius: radius.pill,
            padding: 4,
            flexDirection: "row",
          }}
        >
          {!!unit && index >= 0 && (
            <Animated.View
              style={{
                position: "absolute",
                left: 4,
                top: 4,
                bottom: 4,
                width: unit,
                borderRadius: radius.pill,
                backgroundColor: c.raised,
                shadowColor: c.shadow,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.14,
                shadowRadius: 5,
                elevation: 2,
                transform: [{ translateX: Animated.multiply(offset, unit) }],
              }}
            />
          )}
          {items.map((item) => (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityState={{ selected: item === value }}
              onPress={() => {
                if (value !== item) {
                  void Haptics.selectionAsync().catch(() => {});
                  onChange(item);
                }
              }}
              style={{
                flex: 1,
                minHeight: layout.control,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 4,
                zIndex: 1,
              }}
            >
              <Text
                numberOfLines={1}
                style={[
                  {
                    color: item === value ? c.ink : c.muted,
                    fontSize: 15,
                    textAlign: "center",
                    fontWeight: item === value ? "600" : "500",
                  },
                ]}
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function Segments(props: Options) {
  return props.items.length > 1 && props.items.length <= 3 ? (
    <Segmented {...props} />
  ) : (
    <Pills {...props} />
  );
}

export function Pills({
  items,
  value,
  onChange,
  labels,
}: Options & { labels?: Map<string, string> }) {
  const colors = communityColors[useContext(ThemeMode)];
  const reduce = useContext(ReduceMotion);
  const rail = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef(new Map<string, { x: number; width: number }>());
  const viewport = useRef(0);
  function reveal(animated: boolean) {
    const p = positions.current.get(value);
    if (p && viewport.current)
      rail.current?.scrollTo({
        x: Math.max(0, p.x - (viewport.current - p.width) / 2),
        animated: animated && !reduce,
      });
  }
  useEffect(() => reveal(true), [value, reduce]);
  const { width, fontScale } = useWindowDimensions();
  if (
    items.length > (labels ? 5 : 10) ||
    items.some(
      (id) => (labels?.get(id) ?? id).length * 9 * fontScale > width - 100,
    )
  )
    return (
      <FilterDropdown
        title={labels ? "Choose class" : "Choose an option"}
        labels={labels ?? new Map(items.map((item) => [item, item]))}
        value={value}
        onChange={onChange}
      />
    );

  return (
    <ScrollView
      ref={rail}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      style={{ flexGrow: 0, flexShrink: 0 }}
      onLayout={(e) => {
        viewport.current = e.nativeEvent.layout.width;
        reveal(false);
      }}
      contentContainerStyle={{ gap: 8, alignItems: "center" }}
    >
      {items.map((item) => {
        const selected = item === value,
          label = labels?.get(item) ?? item;
        return (
          <Pressable
            key={item}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            onLayout={(e) => {
              positions.current.set(item, e.nativeEvent.layout);
              if (selected) reveal(false);
            }}
            onPress={() => {
              if (!selected) {
                void Haptics.selectionAsync().catch(() => {});
                onChange(item);
              }
            }}
            style={{
              flexShrink: 0,
              minHeight: layout.control,
              paddingHorizontal: selected ? 15 : 16,
              paddingVertical: selected ? 6 : 7,
              borderRadius: radius.pill,
              borderWidth: selected ? 2 : 1,
              borderColor: selected
                ? c.mode === "light"
                  ? "#222222"
                  : c.ink
                : colors.divider,
              justifyContent: "center",
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: 15,
                flexShrink: 0,
                fontWeight: selected ? "600" : "400",
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function ClassSelector({
  rooms,
  all,
  value,
  onChange,
}: {
  rooms: Pick<Room, "id" | "name" | "section" | "year">[];
  all?: boolean;
  value: string;
  onChange: (id: string) => void;
}) {
  const labels = new Map<string, string>();
  if (all) labels.set("", "All classes");
  const counts = new Map<string, number>();
  for (const room of rooms)
    counts.set(room.name, (counts.get(room.name) ?? 0) + 1);
  const used = new Set(labels.values());
  rooms.forEach((room, i) => {
    const duplicate = counts.get(room.name)! > 1;
    const name = duplicate
      ? [room.name, room.section, room.year].filter(Boolean).join(" · ")
      : room.name;
    labels.set(room.id, used.has(name) ? name + " (" + (i + 1) + ")" : name);
    used.add(name);
  });
  return (
    <FilterDropdown
      title="Choose class"
      labels={labels}
      value={value}
      onChange={onChange}
    />
  );
}

export function FilterDropdown({
  labels,
  value,
  onChange,
  title,
}: Omit<Options, "items"> & { labels: Map<string, string>; title: string }) {
  const [open, setOpen] = useState(false);
  const rotation = useSlide(open ? 1 : 0);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title + ", " + (labels.get(value) || value)}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          alignSelf: "flex-start",
          maxWidth: "100%",
          borderWidth: 1,
          borderRadius: radius.pill,
          borderColor: open ? c.accent : c.border,
          backgroundColor: pressed || open ? c.selected : c.paper,
          minHeight: layout.control,
          paddingHorizontal: 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        })}
      >
        <SlidersHorizontal size={18} color={c.ink} />
        <Text
          numberOfLines={1}
          style={{ flexShrink: 1, fontSize: 15, fontWeight: "600" }}
        >
          {labels.get(value) ?? title}
        </Text>
        <Animated.View
          style={{
            transform: [
              {
                rotate: rotation.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "180deg"],
                }),
              },
            ],
          }}
        >
          <ChevronDown size={18} color={c.ink} />
        </Animated.View>
      </Pressable>
      {open && (
        <Sheet title={title} close={() => setOpen(false)}>
          {[...labels].map(([id, label]) => (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === id }}
              onPress={() => {
                setOpen(false);
                if (id !== value) onChange(id);
              }}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: layout.field,
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: radius.pill,
                backgroundColor:
                  value === id
                    ? c.selected
                    : pressed
                      ? c.surface
                      : "transparent",
              })}
            >
              <Text
                style={{
                  flex: 1,
                  fontSize: 16,
                  fontWeight: value === id ? "600" : "400",
                }}
              >
                {label}
              </Text>
              {value === id && <Check size={20} color={c.accent} />}
            </Pressable>
          ))}
        </Sheet>
      )}
    </>
  );
}

export function StatusFilter({
  items,
  title,
  value,
  onChange,
}: Options & { title: string }) {
  return (
    <FilterDropdown
      title={title}
      labels={
        new Map(items.map((x) => [x, x === "All" ? title + " · All" : x]))
      }
      value={value}
      onChange={onChange}
    />
  );
}
