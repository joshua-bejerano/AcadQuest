import React, {
  createContext,
  useState,
  useMemo,
  useRef,
  useLayoutEffect,
  useContext,
} from "react";
import {
  Pressable,
  ScrollView,
  TextInput,
  View,
  StyleSheet,
  Keyboard,
  ActivityIndicator,
} from "react-native";
import { useIsFocused, useRouter } from "expo-router";
import {
  Search,
  ChevronRight,
  BookOpen,
  ClipboardList,
  GraduationCap,
  Users,
  Gift,
  CalendarDays,
  Layers3,
} from "lucide-react-native";
import { floatingShadow, sizes } from "../../../packages/shared/design";
import {
  searchCategory,
  searchTone,
  type Source,
} from "../../../packages/shared/search";
import { useSuggestions } from "../../../packages/shared/useSuggestions";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { searchVisual } from "./search-visual";

function category(detail: string) {
  const label = detail.split(" · ", 1)[0] || "Result";
  const key = label.toLowerCase();
  const Icon = key.includes("class")
    ? BookOpen
    : key.includes("lesson")
      ? BookOpen
      : key.includes("student")
        ? Users
        : key.includes("grade")
          ? GraduationCap
          : key.includes("reward") || key.includes("redemption")
            ? Gift
            : key.includes("attendance")
              ? CalendarDays
              : key.includes("activity") ||
                  key.includes("assessment") ||
                  key.includes("quiz") ||
                  key.includes("exam")
                ? ClipboardList
                : Layers3;
  return {
    label,
    Icon,
    tone: searchTone(label),
    context: detail.includes(" · ")
      ? detail.slice(detail.indexOf(" · ") + 3)
      : "",
  };
}

type Layer = {
  root: React.RefObject<React.ComponentRef<typeof View> | null>;
  show: (panel: React.ReactNode) => void;
  height: number;
};
const LayerContext = createContext<Layer | null>(null);

// Render above the scroll view so rows outside the header remain tappable on Android.
export function SearchSurface({ children }: { children: React.ReactNode }) {
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const [panel, show] = useState<React.ReactNode>(null);
  const [height, measure] = useState(0);
  const layer = React.useMemo(() => ({ root, show, height }), [height]);
  return (
    <View
      ref={root}
      collapsable={false}
      style={s.fill}
      onLayout={(e) => measure(e.nativeEvent.layout.height)}
    >
      <LayerContext.Provider value={layer}>{children}</LayerContext.Provider>
      {panel}
    </View>
  );
}

export function SearchBar<T>({
  source,
  select,
  placeholder = "Search classes",
}: {
  source: Source<T>;
  select: (item: T) => void;
  placeholder?: string;
}) {
  const field = useRef<React.ComponentRef<typeof View>>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [bounds, resize] = useState({ width: 0, height: 0, y: 0 });
  const layer = useContext(LayerContext)!;
  const router = useRouter();
  const bar = useSuggestions(source);
  const [focused, focus] = useState(false);
  const visible = useIsFocused() && bar.open;
  const resultGroups = useMemo(() => {
    const groups = new Map<string, typeof bar.items>();
    for (const item of bar.items) {
      const name = searchCategory(item.detail);
      groups.set(name, [...(groups.get(name) || []), item]);
    }
    return [...groups.entries()];
  }, [bar.items]);
  const choose = (value: T) => {
    bar.change("");
    input.current?.blur();
    select(value);
  };
  useLayoutEffect(() => {
    if (!visible || !layer.root.current) return;
    let live = true;
    const close = () => input.current?.blur();
    const sub = Keyboard.addListener("keyboardDidHide", close);
    field.current?.measureLayout(layer.root.current, (left, y, width, h) => {
      if (!live) return;
      const top = y + h + 6;
      layer.show(
        <>
          <Pressable
            accessible={false}
            onPress={close}
            style={[StyleSheet.absoluteFill, { top: y + h }]}
          />
          <View
            style={{
              position: "absolute",
              top,
              left,
              width,
              maxHeight: Math.min(360, Math.max(64, layer.height - top - 8)),
              borderRadius: sizes.cardRadius,
              backgroundColor: c.paper,
              borderColor: c.border,
              borderWidth: 1,
              boxShadow: floatingShadow,
            }}
          >
            <ScrollView
              keyboardShouldPersistTaps="always"
              style={{ borderRadius: sizes.cardRadius }}
            >
              {!!bar.message &&
                (bar.failed ? (
                  <Pressable
                    onPress={bar.retry}
                    accessibilityRole="button"
                    accessibilityLabel="Retry search"
                  >
                    <Text
                      accessibilityLiveRegion="polite"
                      style={[
                        s.note,
                        { padding: 16, textAlign: "center", color: c.primary },
                      ]}
                    >
                      {bar.message} · Retry
                    </Text>
                  </Pressable>
                ) : (
                  <View
                    style={{
                      flexDirection: "row",
                      gap: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 16,
                    }}
                  >
                    {bar.loading && (
                      <ActivityIndicator size="small" color={c.primary} />
                    )}
                    <Text accessibilityLiveRegion="polite" style={s.note}>
                      {bar.message}
                    </Text>
                  </View>
                ))}
              {!bar.text && bar.shortcuts.length > 0 && (
                <Text
                  style={{
                    paddingHorizontal: 14,
                    paddingTop: 12,
                    color: c.muted,
                    fontSize: 11,
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: 0.5,
                  }}
                >
                  Available in your workspace
                </Text>
              )}
              {!bar.text && bar.shortcuts.length > 0 && (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                  }}
                >
                  {bar.shortcuts.map((shortcut) => {
                    const { Icon } = category(shortcut.label);
                    const visual = searchVisual(searchTone(shortcut.label));
                    return (
                      <Pressable
                        key={shortcut.label}
                        accessibilityRole="button"
                        onPress={() => {
                          bar.change(shortcut.query);
                          input.current?.focus();
                        }}
                        style={({ pressed }) => [
                          s.row,
                          {
                            minHeight: 46,
                            paddingHorizontal: 13,
                            borderRadius: 24,
                            borderWidth: 1,
                            borderColor: visual.edge,
                            backgroundColor: pressed ? c.selected : visual.tint,
                          },
                        ]}
                      >
                        <Icon size={16} color={visual.ink} />
                        <Text style={{ color: c.ink, fontWeight: "600" }}>
                          {shortcut.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {resultGroups.map(([label, items]) => {
                const { Icon } = category(label);
                const visual = searchVisual(searchTone(label));
                return (
                  <View key={label} style={{ gap: 3, paddingTop: 6 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingHorizontal: 12,
                        paddingVertical: 5,
                      }}
                    >
                      <Icon size={15} color={visual.ink} />
                      <Text style={{ color: visual.ink, fontWeight: "700", fontSize: 12 }}>
                        {label}
                      </Text>
                      <Text style={[s.note, { marginLeft: "auto" }]}>
                        {items.length}
                      </Text>
                    </View>
                    {items.map(({ title, detail, value }, i) => {
                      const { context } = category(detail);
                      return (
                        <Pressable
                          key={i}
                          accessibilityRole="button"
                          onPress={() => choose(value)}
                          style={({ pressed }) => [
                            s.row,
                            {
                              minHeight: 66,
                              paddingHorizontal: 14,
                              paddingVertical: 10,
                              marginHorizontal: 5,
                              borderRadius: 14,
                              borderWidth: 1,
                              borderColor: pressed ? visual.edge : c.line,
                              backgroundColor: pressed ? visual.tint : c.paper,
                            },
                          ]}
                        >
                          <View
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: 12,
                              alignItems: "center",
                              justifyContent: "center",
                              backgroundColor: visual.tint,
                            }}
                          >
                            <Icon size={18} color={visual.ink} />
                          </View>
                          <View style={[s.fill, { gap: 2 }]}>
                            <Text numberOfLines={2} style={s.label}>
                              {title}
                            </Text>
                            {!!context && (
                              <Text numberOfLines={1} style={s.note}>
                                {context}
                              </Text>
                            )}
                          </View>
                          <ChevronRight size={18} color={visual.ink} />
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })}
              {bar.text && bar.count !== undefined && bar.count > 0 && (
                <Text
                  style={[s.note, { paddingHorizontal: 16, paddingTop: 8 }]}
                >
                  {bar.count} {bar.count === 1 ? "result" : "results"}
                </Text>
              )}
              {source.scope === "workspace" && bar.hasMore && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    input.current?.blur();
                    router.push({
                      pathname: "/search",
                      params: { q: bar.text },
                    });
                  }}
                  style={{
                    margin: 6,
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: c.selected,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: c.primary, fontWeight: "700" }}>
                    Show all {bar.count ?? bar.items.length} results
                  </Text>
                </Pressable>
              )}
              {!bar.text && !bar.shortcuts.length && (
                <Text style={[s.note, { padding: 16, textAlign: "center" }]}>
                  Search your available classes, lessons, and activities.
                </Text>
              )}
            </ScrollView>
          </View>
        </>,
      );
    });
    return () => {
      live = false;
      sub.remove();
      layer.show(null);
    };
  }, [layer, bounds, visible, bar.items, bar.message, select, c.canvas]);
  return (
    <View
      ref={field}
      collapsable={false}
      onLayout={(e) => resize(e.nativeEvent.layout)}
      style={[
        s.row,
        {
          paddingLeft: 16,
          paddingRight: 6,
          gap: 0,
          borderRadius: 30,
          borderWidth: 1,
          borderColor: c.border,
          minHeight: sizes.touch,
        },
        focused && s.focusedInput,
      ]}
    >
      <Search size={20} strokeWidth={1.8} color={c.ink} />
      <TextInput
        ref={input}
        accessibilityLabel="Search"
        onFocus={() => {
          focus(true);
          bar.focus(true);
        }}
        onBlur={() => {
          focus(false);
          bar.focus(false);
        }}
        style={[
          s.input,
          s.fill,
          { borderWidth: 0, fontFamily: "Figtree_600SemiBold", padding: 10 },
        ]}
        maxLength={100}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        value={bar.text}
        onChangeText={bar.change}
        returnKeyType="search"
        autoCorrect={false}
        submitBehavior="submit"
        onSubmitEditing={() => {
          if (bar.text.trim() && bar.items.length) choose(bar.items[0].value);
          else if (!bar.text && bar.shortcuts.length)
            bar.change(bar.shortcuts[0].query);
        }}
      />
      {!!bar.text && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => {
            bar.change("");
            input.current?.focus();
          }}
          style={({ pressed }) => ({
            minWidth: 58,
            minHeight: sizes.touch,
            paddingHorizontal: 10,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: sizes.control / 2,
            backgroundColor: pressed ? c.selected : "transparent",
          })}
        >
          <Text style={{ color: c.primary, fontWeight: "700" }}>Clear</Text>
        </Pressable>
      )}
    </View>
  );
}
