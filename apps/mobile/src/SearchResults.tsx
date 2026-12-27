import { title } from "./CommunityControls";
import { Clay } from "./Category";
import { useDockInset } from "./GlassDock";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, ChevronRight, ArrowLeft } from "lucide-react-native";
import { SearchBar, serverSearch, SuggestionRow } from "./Search";
import { HeaderButton, StickyHeader } from "./Headers";
import {
  searchCategory,
  searchPageSize,
  type Destination,
  type SearchPage,
  type Suggestion,
} from "../../../packages/shared/search";
import { api, SessionContext } from "./session";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const cardStyle = {
  borderRadius: 24,
};
export function openResult(record: Destination, teacher: boolean) {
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
      params: {
        ...base,
        target: record.id,
        section:
          record.section === "Redemption requests" ? "Rewards" : record.section,
        student: record.student,
      },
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
}

export function SearchResultsScreen() {
  const dock = useDockInset();
  const { teacher } = React.useContext(SessionContext)!;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [results, setResults] = useState<Suggestion<Destination>[]>([]);
  const [count, setCount] = useState(0);
  const [retryVersion, retry] = useState(0);

  const params = useLocalSearchParams<{ q?: string; page?: string }>();
  const query = typeof params.q === "string" ? params.q : "";
  const page = Math.max(1, Number(params.page) || 1);

  const insets = useSafeAreaInsets();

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
  const pages = Math.max(1, Math.ceil(count / searchPageSize));
  const current = Math.min(page, pages);
  const pageNumbers = [
    ...new Set([1, current - 1, current, current + 1, pages]),
  ]
    .filter((value) => value >= 1 && value <= pages)
    .sort((a, b) => a - b);
  const setPage = (next: number) =>
    router.setParams({ q: query, page: next > 1 ? String(next) : undefined });
  const select = (item: Destination) => openResult(item, teacher);
  return (
    <View
      style={[
        s.fill,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          backgroundColor: c.canvas,
        },
      ]}
    >
      <StickyHeader>
        <View style={s.row}>
          <HeaderButton
            label="Back"
            icon={ArrowLeft}
            action={() =>
              router.canGoBack()
                ? router.back()
                : router.replace(teacher ? "/instructor" : "/")
            }
          />
          <View style={s.fill}>
            <SearchBar
              source={serverSearch}
              placeholder="Search AcadQuest"
              initialQuery={query}
              select={select}
              submit={(q) => router.setParams({ q, page: undefined })}
              clear={() => router.setParams({ q: undefined, page: undefined })}
            />
          </View>
        </View>
      </StickyHeader>
      <ScrollView
        key={query + "/" + page}
        contentContainerStyle={[
          s.page,
          { paddingTop: 24, paddingHorizontal: 24, paddingBottom: dock + 24 },
        ]}
      >
        <Text style={title}>
          Search results{query && !loading && !error ? " (" + count + ")" : ""}
        </Text>
        {loading ? (
          <View
            style={[cardStyle, { padding: 20, alignItems: "center", gap: 9 }]}
          >
            <ActivityIndicator color={c.accent} />
            <Text style={s.note}>Preparing your workspace results…</Text>
          </View>
        ) : error ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => retry((value) => value + 1)}
            style={[cardStyle, { padding: 20, alignItems: "center" }]}
          >
            <Text style={{ color: c.accent, fontWeight: "700" }}>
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
          <View
            style={[cardStyle, { padding: 20, gap: 8, alignItems: "center" }]}
          >
            <Clay name="folder" size={72} />
            <Text style={{ fontWeight: "700" }}>No matches</Text>
            <Text style={s.note}>Try a different search term.</Text>
          </View>
        ) : (
          <View style={{ gap: 18 }}>
            {resultGroups.map(([category, group]) => {
              return (
                <View key={category} style={{ gap: 6 }}>
                  <Text style={s.heading}>{category}</Text>
                  {group.map(({ title, detail, value }, i) => (
                    <SuggestionRow
                      title={title}
                      subtitle={detail.split(" · ").slice(1).join(" · ")}
                      category={category}
                      key={i}
                      open={() => select(value)}
                    />
                  ))}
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
                    {
                      padding: 11,
                      backgroundColor:
                        current <= 1 ? c.disabledFill : "transparent",
                    },
                  ]}
                >
                  <ChevronLeft
                    size={18}
                    color={current <= 1 ? c.disabled : c.accent}
                  />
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
                        minWidth: 44,
                        minHeight: 44,
                        alignItems: "center",
                        justifyContent: "center",
                        borderColor: number === current ? c.accent : c.border,
                        backgroundColor:
                          number === current || pressed ? c.selected : c.paper,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: number === current ? c.accent : c.ink,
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
                    {
                      padding: 11,
                      backgroundColor:
                        current >= pages ? c.disabledFill : "transparent",
                    },
                  ]}
                >
                  <ChevronRight
                    size={18}
                    color={current >= pages ? c.disabled : c.accent}
                  />
                </Pressable>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
