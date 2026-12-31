import { surfaceRadius } from "../../../packages/shared/design";
import { Loader } from "./Loader";
import { Action, Segmented } from "./CommunityControls";
import { StatusFilter } from "./Selection";
import { ReduceMotion } from "./Sheet";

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

import { MainHeader, ResultsField, SuggestionRow } from "./Search";
import { BackButton } from "./Headers";
import { useBack } from "./CommunityScreen";
import { useStaff } from "../../../packages/shared/ratings";
import { useSuggestions } from "../../../packages/shared/useSuggestions";
import { useInbox } from "./Inbox";
import { Directory, openConversation } from "./Directory";
import {
  workspaceResults,
  pageMatches,
  leaderboardRows,
} from "./workspaceResults";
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

const noQuestions = () => [];

export function SearchResultsScreen() {
  const focused = useIsFocused();
  const {
    admin,
    bankSearch,
    teacher,
    rooms,
    select,
    say,
    recentSearches,
    teachingRevision,
  } = React.useContext(SessionContext)!;
  const params = useLocalSearchParams<{
    q?: string;
    category?: string;
    page?: string;
    roomId?: string;
  }>();
  const [text, change] = useState(typeof params.q === "string" ? params.q : "");
  const [mode, switchMode] = useState(
    params.category === "Users" ? "Users" : "Learning",
  );
  const inbox = useInbox();
  const bank =
    teacher && params.category === "Questions" ? bankSearch.current : null;
  const extra =
    admin && params.category === "Instructors"
      ? "Instructors"
      : !teacher &&
          (params.category === "Students" || params.category === "Grades")
        ? params.category
        : params.category === "Messages"
          ? "Messages"
          : bank
            ? "Questions"
            : undefined;
  const [role, filter] = useState("All");
  const [snapshot, loaded] = useState<{ rooms: Room[]; revision: number }>();
  const revision = teachingRevision.current;
  const summary = snapshot?.revision === revision ? snapshot.rooms : undefined;
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  const [limit, extend] = useState(
    searchPageSize * Math.max(1, Math.floor(Number(params.page) || 1)),
  );
  const safe = useSafeAreaInsets();
  const back = useBack(teacher ? "/instructor" : "/");
  const people = mode === "Users";
  const query = text.trim();
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const index = useMemo(
    () => workspaceResults(teacher ? (summary ?? []) : rooms, teacher),
    [teacher, summary, rooms],
  );
  const categories = extra
    ? ["All", extra, ...index.categories.slice(1)]
    : index.categories;
  const [category, choose] = useState(() =>
    params.category && categories.includes(params.category)
      ? params.category
      : "All",
  );
  const scoped = !!extra && category === extra && !people;
  const staff = useStaff(api, focused && scoped && category === "Instructors");
  const questions = useSuggestions(
    bank?.source ?? noQuestions,
    focused && scoped && bank ? query : "",
  );
  useEffect(() => {
    if (!focused || !teacher || people || scoped || summary) return;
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
  }, [focused, teacher, people, attempt, summary, revision, scoped]);
  const source = !scoped
    ? { error, loading: teacher && !summary, retry: () => retry((n) => n + 1) }
    : category === "Messages"
      ? { error: inbox.error, loading: !inbox.items, retry: inbox.refresh }
      : category === "Instructors"
        ? { error: staff.error, loading: !staff.data, retry: staff.reload }
        : {
            error: questions.failed ? questions.message : "",
            loading: questions.loading,
            retry: questions.retry,
          };
  const results = useMemo(() => {
    if (people) return [];
    if (!scoped)
      return index.find(
        query,
        category,
        category === params.category ? params.roomId : undefined,
      );
    if (bank) return questions.items;
    if (category === "Grades")
      return index.find(query, "Classes").map(({ title, detail, value }) => ({
        title,
        detail,
        value: value.room,
      }));
    if (category === "Messages")
      return pageMatches(
        (inbox.items ?? []).map(({ peer, latest }) => ({
          title: peer.name,
          detail: latest.text,
          value: peer.id,
        })),
        query,
      );
    if (category === "Instructors")
      return pageMatches(
        (staff.data?.teachers ?? []).map(({ id, name, email }) => ({
          title: name,
          detail: email,
          value: id,
        })),
        query,
      );
    return pageMatches(leaderboardRows(rooms, params.roomId), query);
  }, [
    people,
    scoped,
    index,
    query,
    category,
    params.category,
    params.roomId,
    bank,
    questions.items,
    inbox.items,
    staff.data,
    rooms,
  ]);
  function reset() {
    extend(searchPageSize);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  const reduced = React.useContext(ReduceMotion);
  const [expanded, expand] = useState(true);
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
  const tiles = () => (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "nowrap",
        gap: 10,
      }}
    >
      {categories.map((name) => {
        const selected = category === name;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            key={name}
            onPress={() => {
              choose(name);
              reset();
            }}
            style={{ width: 90, alignItems: "center", gap: 7 }}
          >
            <View
              style={{
                width: "100%",
                aspectRatio: 1.6,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: surfaceRadius,
                backgroundColor: selected ? c.selected : c.paper,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? c.ink : c.line,
              }}
            >
              <Category name={name} size={36} />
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
  function open(item: (typeof results)[number]["value"]) {
    Keyboard.dismiss();
    if (query)
      recentSearches.current = [
        query,
        ...recentSearches.current.filter((term) => term !== query),
      ].slice(0, 3);
    if (typeof item === "string") {
      if (category === "Messages") return openConversation(item);
      if (category === "Grades") {
        select(item);
        return router.push({ pathname: "/grades", params: { roomId: item } });
      }
      if (category === "Instructors")
        return router.push({
          pathname: "/instructors",
          params: { target: item },
        });
      return router.push({
        pathname: "/students",
        params: { roomId: params.roomId, item },
      });
    }
    if (!("room" in item)) {
      bank?.select(item);
      return router.back();
    }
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
      <MainHeader
        detail={
          <View style={s.row}>
            <BackButton
              action={() => {
                Keyboard.dismiss();
                back();
              }}
            />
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
        }
      >
        <ResultsField
          placeholder={
            people
              ? "Search users by name"
              : category === "Questions"
                ? "Search questions or topics"
                : "Search " +
                  (category === "All" ? "Cogni" : category.toLowerCase())
          }
          value={text}
          change={(value) => {
            change(value);
            reset();
          }}
          submit={search}
          expanded={expanded}
          onExpand={toggle}
        />
      </MainHeader>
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
            {tiles()}
          </ScrollView>
        )}
        {(people || !expanded) && (
          <StatusFilter
            title={people ? "Role" : "Content type"}
            items={
              people
                ? ["All", "Students", "Instructors", "Administrators"]
                : categories
            }
            value={people ? role : category}
            onChange={(value) => {
              if (people) filter(value);
              else choose(value);
              search();
            }}
          />
        )}
        {people ? (
          <Directory
            contacts={params.category === "Users"}
            query={query}
            initialRole={role}
            close={(go) => {
              Keyboard.dismiss();
              go();
            }}
          />
        ) : (
          <>
            {source.error ? (
              <>
                <Text style={s.note}>{source.error}</Text>
                <Action label="Retry" onPress={source.retry} />
              </>
            ) : source.loading ? (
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
            ) : scoped && bank && query.length < 2 ? (
              <Text style={s.note}>
                Type at least 2 characters to search questions.
              </Text>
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
                    key={
                      typeof value === "string"
                        ? value
                        : "room" in value
                          ? [value.room, value.section, value.id].join("/")
                          : value.id
                    }
                    title={title}
                    subtitle={detail}
                    category={
                      typeof value !== "string" && "room" in value
                        ? value.section
                        : category
                    }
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
    </View>
  );
}
