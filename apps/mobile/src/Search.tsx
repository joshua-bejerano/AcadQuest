import { QuickPress } from "./QuickActions";
import { Action, Segmented, title } from "./CommunityControls";
import { Directory } from "./Directory";
import React, { useState, useMemo, useEffect, useRef, useContext } from "react";
import {
  View,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  LayoutAnimation,
  Animated,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, router } from "expo-router";
import {
  Search,
  X,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Clock3,
} from "lucide-react-native";
import {
  searchCategory,
  type Source,
  type Destination,
  type SearchPage,
} from "../../../packages/shared/search";
import { useSuggestions } from "../../../packages/shared/useSuggestions";
import { Text } from "../Type";
import { s, pageFrame, Button, palette as c } from "../ui";
import { Clay, Category } from "./Category";
import { ReduceMotion } from "./Sheet";
import { HeaderButton } from "./Headers";
import { api } from "./session";
import {
  communityColors,
  layout,
  radius,
  symbols,
  elevation,
  typography as t,
} from "./design";

export function SearchSurface({ children }: { children: React.ReactNode }) {
  return <View style={s.fill}>{children}</View>;
}
// Summary-only screens don't carry a complete classroom snapshot.
export const serverSearch: Source<Destination> = async (query, signal) => {
  const result: SearchPage<Destination> = await api.call(
    "search?q=" + encodeURIComponent(query) + "&page=1",
    undefined,
    true,
    signal,
  );
  return result.results;
};
serverSearch.scope = "workspace";

export function SuggestionRow({
  title,
  subtitle,
  category,
  open,
  recent = false,
}: {
  title: string;
  subtitle?: string;
  category: string;
  open: () => void;
  recent?: boolean;
}) {
  return (
    <QuickPress
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={open}
      style={({ pressed }) => [
        s.row,
        {
          paddingVertical: 10,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          gap: 14,
          minHeight: 64,
        },
      ]}
    >
      {recent ? (
        <Clock3 size={22} color={c.muted} />
      ) : (
        <Category name={category} size={46} />
      )}
      <View style={[s.fill, { gap: 3 }]}>
        <Text style={s.label}>{title}</Text>
        {!!subtitle && <Text style={s.note}>{subtitle}</Text>}
      </View>
      <ChevronRight
        size={symbols.small}
        color={c.muted}
        strokeWidth={symbols.stroke}
      />
    </QuickPress>
  );
}
const descriptions: Record<string, string> = {
  Classes: "Find a classroom",
  Lessons: "Explore learning materials",
  Activities: "Find an assignment",
  Assessments: "Browse quizzes and exams",
  Rewards: "Explore class rewards",
  Students: "Search the roster",
  Attendance: "Find a class session",
  Grades: "Review student work",
};

export function SearchBar<T>({
  source,
  workspace,
  select,
  placeholder = "Search classes",
  initialQuery = "",
  submit,
  clear,
}: {
  source: Source<T>;
  workspace?: Source<T>;
  select: (value: T) => void;
  placeholder?: string;
  initialQuery?: string;
  submit?: (query: string) => void;
  clear?: () => void;
}) {
  const afterDismiss = useRef<(() => void) | undefined>(undefined);
  const colors = communityColors[c.mode];
  const { height } = useWindowDimensions();
  const [directoryKey, reset] = useState(0);
  const transition = useRef(new Animated.Value(1)).current;
  const [people, showPeople] = useState(false);
  const safe = useSafeAreaInsets();
  const active = useIsFocused();
  const [visible, show] = useState(false),
    [wide, setWide] = useState(false),
    [recent, remember] = useState<string[]>([]);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [expanded, setExpanded] = useState(false),
    [focused, setFocused] = useState(false);
  const compact = focused && height < 760;
  const reduceMotion = useContext(ReduceMotion);
  const current = wide && workspace ? workspace : source;
  const bar = useSuggestions(current);
  const [allClasses, showAllClasses] = useState(false);
  const scoped = !!workspace && !wide;

  const { change, focus } = bar;
  const query = bar.text.trim();
  const previousQuery = useRef("");
  useEffect(() => change(initialQuery), [initialQuery, change]);
  useEffect(() => {
    if (!active) show(false);
    focus(active && visible && !people);
  }, [active, visible, focus, people]);
  const grouped = useMemo(() => {
    const hits =
      allClasses && scoped && bar.items.length && current.all
        ? current.all(query)
        : bar.items;
    const groups = new Map<string, typeof bar.items>();
    for (const item of hits) {
      const category = searchCategory(item.detail);
      groups.set(category, [...(groups.get(category) || []), item]);
    }
    return Array.from(groups);
  }, [bar.items, current, scoped, allClasses, query]);
  function dismiss() {
    Keyboard.dismiss();
    setExpanded(false);
    showAllClasses(false);
    show(false);
  }
  function save() {
    if (query.length >= 2)
      remember((xs) => [query, ...xs.filter((x) => x !== query)].slice(0, 3));
    dismiss();
  }
  function choose(value: T) {
    save();
    select(value);
  }
  function search() {
    if (people) {
      Keyboard.dismiss();
      return;
    }
    if (query.length < 2 || bar.loading || bar.failed) return;
    if (scoped && bar.hasMore && !allClasses) {
      Keyboard.dismiss();
      showAllClasses(true);
      return;
    }
    if (scoped || current.scope !== "workspace") {
      if (bar.items.length) choose(bar.items[0].value);
      return;
    }
    save();
    if (submit) submit(query);
    else router.push({ pathname: "/search", params: { q: query } });
  }
  function pick(value: string) {
    setExpanded(false);
    showAllClasses(false);
    change(value);
    input.current?.focus();
  }
  const suggestion = bar.shortcuts.find((x) => x.query === query);
  const canSearch =
    query.length >= 2 &&
    !bar.loading &&
    !bar.failed &&
    ((!scoped && current.scope === "workspace") || !!bar.items.length);
  const options = bar.shortcuts;
  return (
    <>
      <View
        style={[
          s.row,
          elevation(c),
          {
            backgroundColor: c.paper,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: c.line,
            paddingHorizontal: 14,
            gap: 0,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search"
          accessibilityHint={placeholder}
          onPress={() => show(true)}
          style={({ pressed }) => [
            s.row,
            s.fill,
            {
              justifyContent: "center",
              minHeight: layout.field,
              gap: 9,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            },
          ]}
        >
          <Search size={20} strokeWidth={2} color={c.ink} />
          <Text numberOfLines={1} style={s.label}>
            {initialQuery || placeholder}
          </Text>
        </Pressable>
        {!!initialQuery && clear && (
          <HeaderButton label="Clear search" icon={X} action={clear} />
        )}
      </View>
      {(visible || !!afterDismiss.current) && active && (
        <Modal
          visible={visible}
          onDismiss={() => {
            const open = afterDismiss.current;
            afterDismiss.current = undefined;
            open?.();
          }}
          transparent
          animationType={reduceMotion ? "none" : "fade"}
          onShow={() => input.current?.focus()}
          onRequestClose={dismiss}
          statusBarTranslucent
        >
          <KeyboardAvoidingView
            style={{
              flex: 1,
              backgroundColor: colors.surface,
              paddingTop: safe.top + 8,
              paddingLeft: safe.left,
              paddingRight: safe.right,
            }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={dismiss}
              style={[pageFrame, s.fill, { paddingHorizontal: 16, gap: 12 }]}
            >
              <View style={[s.row, { paddingHorizontal: 8 }]}>
                <View style={s.fill}>
                  <Text style={compact ? s.heading : title}>Search</Text>
                </View>
                <HeaderButton label="Close search" icon={X} action={dismiss} />
              </View>
              <View
                style={[
                  elevation(c),
                  {
                    flex: 1,
                    backgroundColor: c.paper,
                    borderRadius: 26,
                    paddingHorizontal: 18,
                    paddingTop: compact ? 10 : 20,
                    paddingBottom: 6,
                    gap: compact ? 8 : 14,
                  },
                ]}
              >
                <Segmented
                  items={["AcadQuest", "Users"]}
                  value={people ? "Users" : "AcadQuest"}
                  onChange={(mode) => {
                    if (!reduceMotion)
                      LayoutAnimation.configureNext(
                        LayoutAnimation.Presets.easeInEaseOut,
                      );
                    setExpanded(false);
                    if (!reduceMotion) {
                      transition.setValue(0.3);
                      Animated.timing(transition, {
                        toValue: 1,
                        duration: 180,
                        useNativeDriver: true,
                      }).start();
                    }
                    const previous = previousQuery.current;
                    previousQuery.current = bar.text;
                    change(previous);
                    showPeople(mode === "Users");
                  }}
                />
                <View
                  style={[
                    s.row,
                    {
                      minHeight: 56,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: focused ? c.ink : colors.inputBorder,
                      paddingHorizontal: 12,
                      gap: 8,
                    },
                  ]}
                >
                  {bar.loading ? (
                    <ActivityIndicator color={c.accent} />
                  ) : (
                    <Search
                      size={22}
                      color={c.ink}
                      strokeWidth={symbols.stroke}
                    />
                  )}
                  <TextInput
                    keyboardAppearance={c.mode}
                    selectionColor={c.accent}
                    autoFocus
                    ref={input}
                    accessibilityLabel="Search"
                    placeholder={
                      people
                        ? "Search users by name"
                        : wide || placeholder === "Search AcadQuest"
                          ? "Classes, lessons or activities"
                          : placeholder
                    }
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={100}
                    value={bar.text}
                    onChangeText={(text) => {
                      showAllClasses(false);
                      change(text);
                    }}
                    onFocus={() => {
                      setFocused(true);
                      setExpanded(false);
                    }}
                    onBlur={() => setFocused(false)}
                    style={[
                      s.input,
                      s.fill,
                      {
                        outlineStyle: "solid",
                        outlineWidth: 0,
                        borderWidth: 0,
                        paddingHorizontal: 0,
                      },
                    ]}
                    returnKeyType="search"
                    submitBehavior="submit"
                    onKeyPress={(e) => {
                      if (e.nativeEvent.key === "Escape") dismiss();
                    }}
                    onSubmitEditing={() =>
                      people
                        ? Keyboard.dismiss()
                        : bar.items.length
                          ? choose(bar.items[0].value)
                          : search()
                    }
                  />
                  {!!bar.text && (
                    <HeaderButton
                      label="Clear search"
                      icon={X}
                      action={() => pick("")}
                    />
                  )}
                </View>
                <Animated.ScrollView
                  key={people ? "users" + directoryKey : "academic" + query}
                  keyboardDismissMode="on-drag"
                  keyboardShouldPersistTaps="always"
                  style={[s.fill, { opacity: transition }]}
                  contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
                >
                  {people ? (
                    <Directory
                      query={query}
                      close={(navigate) => {
                        // Finish closing the search modal before presenting another iOS sheet.
                        if (Platform.OS === "ios")
                          afterDismiss.current = navigate;
                        dismiss();
                        if (Platform.OS !== "ios") navigate();
                      }}
                    />
                  ) : (
                    <>
                      {!query && (
                        <>
                          {!!recent.length && (
                            <View>
                              <Text style={s.note}>Recent searches</Text>
                              {recent.map((name) => (
                                <SuggestionRow
                                  recent
                                  key={name}
                                  title={name}
                                  category=""
                                  open={() => pick(name)}
                                />
                              ))}
                            </View>
                          )}
                          {options.length ? (
                            <View>
                              <Text style={s.note}>Suggested categories</Text>
                              {options.map((x) => (
                                <SuggestionRow
                                  key={x.label}
                                  title={x.label}
                                  subtitle={descriptions[x.label]}
                                  category={x.label}
                                  open={() => pick(x.query)}
                                />
                              ))}
                            </View>
                          ) : (
                            <Text style={s.note}>{placeholder}</Text>
                          )}
                        </>
                      )}
                      {bar.message &&
                      !bar.failed &&
                      !bar.loading &&
                      !bar.items.length ? (
                        <View style={{ alignItems: "center", paddingTop: 14 }}>
                          <Clay name="folder" size={64} />
                        </View>
                      ) : null}
                      {!!bar.message && (
                        <Text accessibilityLiveRegion="polite" style={s.note}>
                          {bar.message}
                        </Text>
                      )}
                      {bar.failed && (
                        <Button label="Retry search" onPress={bar.retry} />
                      )}
                      {!!bar.items.length && (
                        <Text style={s.note}>
                          Best matches
                          {bar.count !== undefined
                            ? " (" + bar.count + ")"
                            : ""}
                        </Text>
                      )}
                      {grouped.map(([category, items]) => (
                        <View key={category}>
                          <Text
                            style={[
                              t.caption,
                              { fontWeight: "600", color: c.accent },
                            ]}
                          >
                            {category}
                          </Text>
                          {items.map(({ title, detail, value }, i) => (
                            <SuggestionRow
                              key={i}
                              title={title}
                              category={category}
                              subtitle={detail
                                .split(" · ")
                                .slice(1)
                                .join(" · ")}
                              open={() => choose(value)}
                            />
                          ))}
                        </View>
                      ))}
                      {!allClasses &&
                        bar.hasMore &&
                        current.scope === "workspace" && (
                          <Button
                            label={"Show all " + bar.count + " results"}
                            onPress={search}
                          />
                        )}
                    </>
                  )}
                </Animated.ScrollView>
              </View>
              {!people && (options.length > 1 || workspace) && (
                <View
                  style={{
                    borderRadius: 24,
                    ...elevation(c),
                    shadowOpacity: 0.065,
                    backgroundColor: c.paper,
                    paddingHorizontal: 18,
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    style={[s.row, { minHeight: 58 }]}
                    onPress={() => {
                      Keyboard.dismiss();
                      if (!reduceMotion)
                        LayoutAnimation.configureNext(
                          LayoutAnimation.Presets.easeInEaseOut,
                        );
                      setExpanded(!expanded);
                    }}
                  >
                    <Text style={[s.note, s.fill]}>
                      {workspace ? "Search in" : "Content type"}
                    </Text>
                    <Text style={s.label}>
                      {workspace
                        ? wide
                          ? "All AcadQuest"
                          : "Classes"
                        : suggestion?.label || "All"}
                    </Text>
                    {expanded ? (
                      <ChevronUp size={18} color={c.muted} />
                    ) : (
                      <ChevronDown size={18} color={c.muted} />
                    )}
                  </Pressable>
                  {expanded && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="always"
                      contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
                    >
                      {(workspace
                        ? ["Classes", "All AcadQuest"]
                        : ["All", ...options.map((x) => x.label)]
                      ).map((label) => {
                        const selected =
                          label ===
                          (workspace
                            ? wide
                              ? "All AcadQuest"
                              : "Classes"
                            : suggestion?.label || "All");
                        return (
                          <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => {
                              if (workspace) {
                                setWide(label === "All AcadQuest");
                                pick(query);
                              } else
                                pick(
                                  options.find((x) => x.label === label)
                                    ?.query || "",
                                );
                            }}
                            style={[
                              s.row,
                              {
                                borderWidth: 1,
                                borderColor: selected ? c.ink : colors.divider,
                                borderRadius: radius.pill,
                                paddingHorizontal: 14,
                                minHeight: 44,
                                backgroundColor: selected
                                  ? colors.surface
                                  : c.paper,
                              },
                            ]}
                          >
                            <Text style={t.card}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>
              )}
              {!compact && (
                <View
                  style={[
                    s.row,
                    {
                      paddingHorizontal: 10,
                      justifyContent: "space-between",
                      paddingBottom: Math.max(12, safe.bottom),
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    style={{ minHeight: 44, justifyContent: "center" }}
                    onPress={() => {
                      setWide(false);
                      previousQuery.current = "";
                      reset((x) => x + 1);
                      remember([]);
                      pick("");
                    }}
                  >
                    <Text
                      style={[s.label, { textDecorationLine: "underline" }]}
                    >
                      Clear all
                    </Text>
                  </Pressable>
                  <Action
                    label={people ? "Done" : "Search"}
                    disabled={!people && !canSearch}
                    onPress={people ? dismiss : search}
                  />
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </>
  );
}
