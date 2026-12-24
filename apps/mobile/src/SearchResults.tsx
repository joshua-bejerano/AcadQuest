import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Gift,
  GraduationCap,
  Layers3,
  Search,
  Users,
} from "lucide-react-native";
import {
  searchCategory,
  searchTone,
  type Destination,
  type SearchPage,
  type Suggestion,
} from "../../../packages/shared/search";
import { api, SessionContext } from "./session";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { searchVisual } from "./search-visual";

const pageSize = 10;
function resultIcon(category: string) {
  const key = category.toLowerCase();
  if (key.includes("class") || key.includes("lesson")) return BookOpen;
  if (key.includes("student")) return Users;
  if (key.includes("grade")) return GraduationCap;
  if (key.includes("reward") || key.includes("redemption")) return Gift;
  if (key.includes("attendance")) return CalendarDays;
  if (["activity", "assessment", "quiz", "exam"].some((x) => key.includes(x)))
    return ClipboardList;
  return Layers3;
}
const cardStyle = {
  backgroundColor: c.paper,
  borderRadius: 18,
  borderWidth: 1,
  borderColor: c.border,
};
export function SearchResultsScreen() {
  const { teacher } = React.useContext(SessionContext)!;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [results, setResults] = useState<Suggestion<Destination>[]>([]);
  const [count, setCount] = useState(0);
  const [retryVersion, retry] = useState(0);
  const searchInput = React.useRef<React.ComponentRef<typeof TextInput>>(null);
  const params = useLocalSearchParams<{ q?: string; page?: string }>();
  const query = typeof params.q === "string" ? params.q : "";
  const page = Math.max(1, Number(params.page) || 1);
  const [draft, setDraft] = useState(query);
  const insets = useSafeAreaInsets();
  useEffect(() => setDraft(query), [query]);
  const resultGroups = useMemo(() => {
    const groups = new Map<string, Suggestion<Destination>[]>();
    for (const result of results) {
      const category = searchCategory(result.detail);
      groups.set(category, [...(groups.get(category) || []), result]);
    }
    return [...groups.entries()];
  }, [results]);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    if (query.trim().length < 2) {
      setResults([]);
      setCount(0);
      setLoading(false);
      return () => controller.abort();
    }
    setLoading(true);
    void api
      .call(
        "search?q=" + encodeURIComponent(query) + "&page=" + page,
        undefined,
        true,
        controller.signal,
      )
      .then((response: SearchPage<Destination>) => {
        setResults(response.results);
        setCount(response.count);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [query, page, retryVersion]);
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const current = Math.min(page, pages);
  const pageNumbers = [...new Set([1, current - 1, current, current + 1, pages])]
    .filter((value) => value >= 1 && value <= pages)
    .sort((a, b) => a - b);
  const setPage = (next: number) =>
    router.setParams({ q: query, page: next > 1 ? String(next) : undefined });
  const select = (record: Destination) => {
    const base = { roomId: record.room, item: record.id };
    if (teacher) {
      if (record.section === "Classes")
        return router.push({
          pathname: "/teaching-class",
          params: { roomId: record.room },
        });
      if (record.section === "Lessons")
        return router.push({ pathname: "/teaching-lesson", params: base });
      return router.push({
        pathname: "/teaching-class",
        params: { ...base, section: record.section, student: record.student },
      });
    }
    const routes: Partial<Record<Destination["section"], string>> = {
      Classes: "/classroom",
      Lessons: "/lesson",
      Activities: "/activity",
      Assessments: "/quiz",
      Rewards: "/reward-details",
    };
    const pathname = routes[record.section];
    if (pathname) router.push({ pathname, params: base });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={{
        padding: 20,
        paddingTop: Math.max(14, insets.top),
        paddingBottom: insets.bottom + 28,
        gap: 16,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        style={[s.row, { alignSelf: "flex-start", gap: 5 }]}
      >
        <ChevronLeft size={17} color={c.primary} />
        <Text style={{ color: c.primary, fontWeight: "600" }}>Back</Text>
      </Pressable>
      <View style={{ gap: 4 }}>
        <Text
          style={{
            color: c.primary,
            fontSize: 11,
            fontWeight: "700",
            letterSpacing: 0.7,
            textTransform: "uppercase",
          }}
        >
          Workspace search
        </Text>
        <Text style={{ fontSize: 26, fontWeight: "700" }}>Search results</Text>
        {!!query && (
          <Text style={{ color: c.muted }}>
            Results for “{query}” · {count}
          </Text>
        )}
      </View>
      <View
        style={[
          s.row,
          {
            gap: 8,
            paddingHorizontal: 12,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 18,
            minHeight: 52,
          },
        ]}
      >
        <Search size={19} color={c.muted} />
        <TextInput
          ref={searchInput}
          accessibilityLabel="Search your workspace"
          value={draft}
          onChangeText={setDraft}
          placeholder="Search classes, lessons, or activities"
          placeholderTextColor={c.muted}
          maxLength={100}
          style={[s.input, s.fill, { borderWidth: 0, paddingHorizontal: 2 }]}
          returnKeyType="search"
          onSubmitEditing={() =>
            router.setParams({ q: draft, page: undefined })
          }
        />
        {!!draft && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => {
              setDraft("");
              router.setParams({ q: undefined, page: undefined });
              searchInput.current?.focus();
            }}
            style={({ pressed }) => ({
              minHeight: 44,
              minWidth: 52,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 20,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ color: c.muted, fontWeight: "700" }}>Clear</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search"
          disabled={draft.trim().length < 2}
          onPress={() => router.setParams({ q: draft, page: undefined })}
          style={{ paddingHorizontal: 8, paddingVertical: 9, opacity: draft.trim().length < 2 ? 0.5 : 1 }}
        >
          <Text style={{ color: c.primary, fontWeight: "700" }}>Search</Text>
        </Pressable>
      </View>
      {loading ? (
        <View
          style={[cardStyle, { padding: 20, alignItems: "center", gap: 9 }]}
        >
          <ActivityIndicator color={c.primary} />
          <Text style={s.note}>Preparing your workspace results…</Text>
        </View>
      ) : error ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => retry((value) => value + 1)}
          style={[cardStyle, { padding: 20, alignItems: "center" }]}
        >
          <Text style={{ color: c.primary, fontWeight: "700" }}>
            Search unavailable. Tap to retry.
          </Text>
        </Pressable>
      ) : !query.trim() || query.trim().length < 2 ? (
        <View style={[cardStyle, { padding: 20 }]}>
          <Text style={s.note}>
            Enter at least 2 characters to search your available workspace.
          </Text>
        </View>
      ) : !results.length ? (
        <View style={[cardStyle, { padding: 20, gap: 5 }]}>
          <Text style={{ fontWeight: "700" }}>No matches</Text>
          <Text style={s.note}>Try a different search term.</Text>
        </View>
      ) : (
        <View style={{ gap: 18 }}>
          {resultGroups.map(([category, group]) => {
            const Icon = resultIcon(category);
            const visual = searchVisual(searchTone(category));
            return (
              <View key={category} style={{ gap: 7 }}>
                <View style={[s.row, { justifyContent: "space-between", paddingHorizontal: 2 }]}>
                  <Text style={{ color: visual.ink, fontSize: 12, fontWeight: "700" }}>
                    {category}
                  </Text>
                  <Text style={s.note}>{group.length}</Text>
                </View>
                {group.map(({ title, detail, value }, index) => {
                  const context = detail.includes(" · ")
                    ? detail.slice(detail.indexOf(" · ") + 3)
                    : "";
                  return (
                    <Pressable
                      key={index}
                      onPress={() => select(value)}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        cardStyle,
                        s.row,
                        {
                          minHeight: 78,
                          padding: 13,
                          gap: 12,
                          borderColor: pressed ? visual.edge : c.border,
                          backgroundColor: pressed ? c.selected : c.paper,
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 14,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: visual.tint,
                        }}
                      >
                        <Icon size={19} color={visual.ink} />
                      </View>
                      <View style={[s.fill, { gap: 3 }]}>
                        <Text numberOfLines={2} style={{ fontWeight: "700" }}>
                          {title}
                        </Text>
                        {!!context && (
                          <Text numberOfLines={1} style={s.note}>
                            {context}
                          </Text>
                        )}
                      </View>
                      <ChevronRight size={18} color={c.muted} />
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
          {pages > 1 && (
            <View
              style={[
                s.row,
                {
                  justifyContent: "center",
                  flexWrap: "wrap",
                  gap: 7,
                  paddingVertical: 10,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous page"
                disabled={current <= 1}
                onPress={() => setPage(current - 1)}
                style={[
                  cardStyle,
                  { padding: 11, opacity: current <= 1 ? 0.45 : 1 },
                ]}
              >
                <ChevronLeft size={18} color={c.primary} />
              </Pressable>
              <Text style={[s.note, { minWidth: 86, textAlign: "center" }]}>
                Page {current} of {pages}
              </Text>
              {pageNumbers.map((number) => (
                <Pressable
                  key={number}
                  accessibilityRole="button"
                  accessibilityLabel={`Page ${number}`}
                  accessibilityState={{ selected: number === current }}
                  onPress={() => setPage(number)}
                  style={({ pressed }) => [
                    cardStyle,
                    {
                      minWidth: 42,
                      minHeight: 42,
                      alignItems: "center",
                      justifyContent: "center",
                      borderColor: number === current ? c.primary : c.border,
                      backgroundColor:
                        number === current || pressed ? c.selected : c.paper,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: number === current ? c.primary : c.ink,
                      fontWeight: "700",
                    }}
                  >
                    {number}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next page"
                disabled={current >= pages}
                onPress={() => setPage(current + 1)}
                style={[
                  cardStyle,
                  { padding: 11, opacity: current >= pages ? 0.45 : 1 },
                ]}
              >
                <ChevronRight size={18} color={c.primary} />
              </Pressable>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}
