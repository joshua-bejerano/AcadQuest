import { Action, Pills, Segmented } from "./CommunityControls";
import { Clay } from "./Category";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Keyboard, ScrollView, View } from "react-native";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { SearchField, SuggestionRow } from "./Search";
import { HeaderButton } from "./Headers";
import { useBack } from "./CommunityScreen";
import { Directory } from "./Directory";
import { workspaceResults } from "./workspaceResults";
import type { Room } from "../../../packages/shared/index";
import {
  searchPageSize,
  type Destination,
} from "../../../packages/shared/search";
import { api, SessionContext } from "./session";
import { Text } from "../Type";
import { palette as c, s, pageFrame } from "../ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { contentInset } from "./design";

function openResult(record: Destination, teacher: boolean, type?: string) {
  const base = { roomId: record.room, item: record.id, ...(type && { type }) };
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
  const focused = useIsFocused();
  const { teacher, rooms, select, say, recentSearches, teachingRevision } =
    React.useContext(SessionContext)!;
  const params = useLocalSearchParams<{
    q?: string;
    category?: string;
    page?: string;
  }>();
  const [text, change] = useState(typeof params.q === "string" ? params.q : "");
  const [mode, switchMode] = useState("Cogni");
  const [role, filter] = useState("All");
  const [category, choose] = useState(
    params.category === "Classes" ? "Classes" : "All",
  );
  const [snapshot, loaded] = useState<{ rooms: Room[]; revision: number }>();
  const revision = teachingRevision.current;
  const summary = snapshot?.revision === revision ? snapshot.rooms : undefined;
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  const [limit, extend] = useState(
    searchPageSize * Math.max(1, Math.floor(Number(params.page) || 1)),
  );
  const safe = useSafeAreaInsets();
  const back = useBack();
  const people = mode === "Users";
  const query = text.trim();
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (!focused || !teacher || people || summary) return;
    const controller = new AbortController();
    const { signal } = controller;
    fail("");
    void api
      .call("rooms?summary=1", undefined, true, signal)
      .then((data) => {
        if (!signal.aborted) loaded({ rooms: data, revision });
      })
      .catch((error) => {
        if (!signal.aborted) fail(error.message || "Could not load classes.");
      });
    return () => controller.abort();
  }, [focused, teacher, people, attempt, summary, revision]);
  const index = useMemo(
    () => workspaceResults(teacher ? (summary ?? []) : rooms, teacher),
    [teacher, summary, rooms],
  );
  const results = useMemo(
    () => (people ? [] : index.find(query, category)),
    [index, people, query, category],
  );
  function reset() {
    extend(searchPageSize);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function open(item: Destination) {
    Keyboard.dismiss();
    if (query)
      recentSearches.current = [
        query,
        ...recentSearches.current.filter((term) => term !== query),
      ].slice(0, 3);
    select(item.room);
    say("");
    const type =
      !teacher && item.section === "Assessments"
        ? rooms
            .find((room) => room.id === item.room)
            ?.quizzes.find((quiz) => quiz.id === item.id)?.type
        : undefined;
    openResult(item, teacher, type);
  }
  return (
    <View
      style={[
        s.fill,
        {
          paddingTop: safe.top,
          paddingLeft: safe.left,
          paddingRight: safe.right,
          backgroundColor: c.canvas,
        },
      ]}
    >
      <View
        style={[
          pageFrame,
          s.row,
          { paddingHorizontal: contentInset, paddingVertical: 10 },
        ]}
      >
        <HeaderButton label="Back" icon={ArrowLeft} action={back} />
        <View style={s.fill}>
          <SearchField
            value={text}
            change={(value) => {
              change(value);
              reset();
            }}
            placeholder={
              people
                ? "Search users by name"
                : category === "All"
                  ? "Search Cogni"
                  : "Search " + category.toLowerCase()
            }
            escape={back}
          />
        </View>
      </View>
      <ScrollView
        ref={scroll}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          pageFrame,
          {
            gap: 18,
            paddingHorizontal: contentInset,
            paddingBottom: safe.bottom + 24,
            paddingTop: 6,
          },
        ]}
      >
        <Segmented
          items={["Cogni", "Users"]}
          value={mode}
          onChange={(value) => {
            switchMode(value);
            reset();
          }}
        />
        {people ? (
          <Directory
            query={query}
            selectedRole={role}
            onRole={(value) => {
              filter(value);
              reset();
            }}
            close={(go) => {
              Keyboard.dismiss();
              go();
            }}
          />
        ) : (
          <>
            <Pills
              items={index.categories}
              value={category}
              onChange={(value) => {
                choose(value);
                reset();
              }}
            />
            {error ? (
              <>
                <Text style={s.note}>{error}</Text>
                <Action label="Retry" onPress={() => retry((n) => n + 1)} />
              </>
            ) : teacher && !summary ? (
              <ActivityIndicator color={c.accent} />
            ) : !query && category === "All" ? (
              recentSearches.current.length ? (
                <View>
                  <Text style={s.heading}>Recent searches</Text>
                  {recentSearches.current.map((term) => (
                    <SuggestionRow
                      key={term}
                      recent
                      title={term}
                      category="Search"
                      open={() => {
                        change(term);
                        reset();
                      }}
                    />
                  ))}
                </View>
              ) : (
                <Text style={s.note}>
                  Search by name or choose a category to browse your classes and
                  coursework.
                </Text>
              )
            ) : !results.length ? (
              <View style={{ alignItems: "center", gap: 10 }}>
                <Clay name="folder" size={72} />
                <Text style={s.heading}>No matches</Text>
                <Text style={s.note}>Try another term or category.</Text>
              </View>
            ) : (
              <View>
                <Text style={s.heading}>
                  {results.length} {results.length === 1 ? "result" : "results"}
                </Text>
                {results.slice(0, limit).map(({ title, detail, value }) => (
                  <SuggestionRow
                    key={[value.room, value.section, value.id].join("/")}
                    title={title}
                    subtitle={detail}
                    category={value.section}
                    open={() => open(value)}
                  />
                ))}
                {results.length > limit && (
                  <Action
                    label="Show more results"
                    secondary
                    onPress={() => extend(limit + searchPageSize)}
                  />
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
