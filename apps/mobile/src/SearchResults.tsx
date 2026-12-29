import { Loader } from "./Loader";
import { Action, Segmented } from "./CommunityControls";
import { FormSheet, ReduceMotion } from "./Sheet";

import { Category, Clay } from "./Category";
import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutAnimation,
  Pressable,
  Keyboard,
  ScrollView,
  View,
} from "react-native";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";

import { SearchField, SuggestionRow } from "./Search";
import { BackButton } from "./Headers";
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
import { contentInset, elevation } from "./design";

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
  const [mode, switchMode] = useState("Learning");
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
  const reduced = React.useContext(ReduceMotion);
  const [expanded, expand] = useState(true),
    [draft, setDraft] = useState<string>();
  function toggle(show: boolean) {
    if (!reduced)
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (!show) Keyboard.dismiss();
    expand(show);
  }
  function search() {
    if (query)
      recentSearches.current = [
        query,
        ...recentSearches.current.filter((v) => v !== query),
      ].slice(0, 3);
    toggle(false);
    reset();
  }
  function clear() {
    change("");
    choose("All");
    filter("All");
    reset();
    toggle(true);
  }
  const tiles = (sheet: boolean) => (
    <View
      style={{
        flexDirection: "row",
        flexWrap: sheet ? "wrap" : "nowrap",
        gap: 10,
      }}
    >
      {index.categories.map((name) => {
        const selected = (sheet ? draft : category) === name;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            key={name}
            onPress={() => {
              if (sheet) setDraft(name);
              else {
                choose(name);
                reset();
              }
            }}
            style={{ width: sheet ? "30%" : 90, alignItems: "center", gap: 7 }}
          >
            <View
              style={{
                width: "100%",
                aspectRatio: sheet ? 1 : 1.6,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 16,
                backgroundColor: selected ? c.selected : c.paper,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? c.ink : c.line,
              }}
            >
              <Category name={name} size={sheet ? 48 : 36} />
            </View>
            <Text
              numberOfLines={2}
              style={{
                fontSize: 12,
                textAlign: "center",
                fontWeight: selected ? "700" : "400",
              }}
            >
              {name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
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
        <BackButton action={back} />
        <View style={s.fill}>
          <Segmented
            items={["Learning", "Users"]}
            value={mode}
            onChange={(value) => {
              switchMode(value);
              reset();
            }}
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
        {!people && expanded && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {tiles(false)}
          </ScrollView>
        )}
        <View
          style={[
            elevation(c),
            {
              padding: 18,
              borderRadius: 24,
              backgroundColor: c.paper,
              gap: 14,
            },
          ]}
        >
          <Pressable
            onPress={() => toggle(!expanded)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            style={s.row}
          >
            <Text style={s.heading}>{people ? "Who?" : "What?"}</Text>
            {!expanded && (
              <Text style={s.fill} numberOfLines={1}>
                {query || "Search"}
              </Text>
            )}
          </Pressable>
          {expanded && (
            <SearchField
              submit={search}
              value={text}
              change={(value) => {
                change(value);
                reset();
              }}
              placeholder={
                people
                  ? "Search users by name"
                  : "Search " +
                    (category === "All" ? "Cogni" : category.toLowerCase())
              }
              escape={back}
            />
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Keyboard.dismiss();
            setDraft(people ? role : category);
          }}
          style={[
            s.row,
            elevation(c),
            {
              padding: 18,
              borderRadius: 18,
              backgroundColor: c.paper,
              justifyContent: "space-between",
            },
          ]}
        >
          <Text style={s.note}>Filters</Text>
          <Text style={s.label}>{people ? role : category}</Text>
        </Pressable>
        {people ? (
          <Directory
            query={query}
            initialRole={role}
            close={(go) => {
              Keyboard.dismiss();
              go();
            }}
          />
        ) : (
          <>
            {error ? (
              <>
                <Text style={s.note}>{error}</Text>
                <Action label="Retry" onPress={() => retry((n) => n + 1)} />
              </>
            ) : teacher && !summary ? (
              <Loader color={c.accent} />
            ) : !query && category === "All" ? (
              <>
                {recentSearches.current.length ? (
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
                    Search by name or choose a category to browse your classes
                    and coursework.
                  </Text>
                )}
                {index
                  .find("", "Classes")
                  .slice(0, 3)
                  .map(({ title, value }) => (
                    <SuggestionRow
                      key={value.room}
                      category="Classes"
                      title={title}
                      subtitle="Suggested class"
                      open={() => open(value)}
                    />
                  ))}
              </>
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
      <View
        style={[
          s.row,
          pageFrame,
          {
            paddingHorizontal: contentInset,
            paddingVertical: 12,
            paddingBottom: Math.max(12, safe.bottom),
            justifyContent: "space-between",
            backgroundColor: c.paper,
          },
        ]}
      >
        <Action label="Clear all" secondary onPress={clear} />
        <Action
          label={expanded ? "Search" : "Edit search"}
          onPress={expanded ? search : () => toggle(true)}
        />
      </View>
      {draft !== undefined && (
        <FormSheet
          title="Filters"
          close={() => setDraft(undefined)}
          footer={
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Action
                label="Clear all"
                secondary
                onPress={() => setDraft("All")}
              />
              <Action
                label="Show results"
                onPress={() => {
                  if (people) filter(draft);
                  else choose(draft);
                  setDraft(undefined);
                  search();
                }}
              />
            </View>
          }
        >
          <Text style={s.heading}>{people ? "Role" : "Content type"}</Text>
          {people ? (
            <Segmented
              items={["All", "Students", "Instructors", "Administrators"]}
              value={draft}
              onChange={setDraft}
            />
          ) : (
            tiles(true)
          )}
        </FormSheet>
      )}
    </View>
  );
}
