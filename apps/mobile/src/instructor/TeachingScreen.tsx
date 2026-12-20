import { SearchBar, SearchSurface } from "../Search";
import {
  workspaceSearch,
  reviewItems,
  attendanceTarget,
  recordSection,
  type RecordLink,
} from "../../../../packages/shared/search";
import { useDialog } from "../Sheet";
import { Invitation } from "./Invitation";
import { RecordSheet, RequestState } from "./RecordSheet";
import {
  ClassroomOverview,
  Disclosure,
  sections,
  type Section,
} from "../Classroom";
import { Categories } from "../../Discovery";
import {
  DashboardHeader,
  StickyHeader,
  HeaderButton,
  PageHeader,
} from "../Headers";
import { ClassListings, Review } from "./Review";
import { VisibilityControls, availability } from "./Visibility";
import { Ellipsis } from "lucide-react-native";
import { Text } from "../../Type";
import React, { useState, useContext, useCallback } from "react";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { View, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { randomUUID } from "expo-crypto";
import { api, SessionContext } from "../session";
import { s, palette as c, Skeleton } from "../../ui";
import {
  SetEditing,
  tabInset,
  useOpenTab,
  usePageScroll,
} from "../../navigation";

import type { Room } from "../../../../packages/shared";
import type {
  Draft,
  Dashboard as Data,
} from "../../../../packages/shared/teaching";
import { Button, Card, Options, usePullToRefresh, type Run } from "../controls";
import { ProfileSettings } from "../ProfileSettings";
import { Banks, Workspace } from "./Banks";
import { Dashboard, DashboardFilters } from "./Dashboard";
import {
  Activities,
  ClassroomForm,
  People,
  Published,
  Rewards,
} from "./Management";
import { Editor, type EditorItem } from "./Editor";
import { Attendance } from "./Attendance";
const tabs = {
  Dashboard: "/instructor",
  Classes: "/instructor/classes",
  Assessments: "/instructor/assessments",
  Activities: "/instructor/activities",
  Profile: "/instructor/profile",
} as const;
export function TeachingScreen({
  tab,
  detail = false,
}: {
  tab: keyof typeof tabs;
  detail?: boolean;
}) {
  const notify = useDialog();
  const {
    roomId,
    section: route,
    target,
    student,
  } = useLocalSearchParams<{
    roomId?: string;
    section?: string;
    target?: string;
    student?: string;
  }>();
  const section =
    route && Object.hasOwn(sections, route) ? (route as Section) : undefined;
  const [banks, showBanks] = useState(false);
  const [review, reviewing] = useState(false),
    [more, menu] = useState(false);
  const {
    admin,
    user,
    selected,
    select,
    signOut,
    updateName,
    teachingRevision,
  } = useContext(SessionContext)!;
  const [details, profileData] = useState<{
    name: string;
    email: string;
    compact: boolean;
    version: number;
  }>();
  const [savedAt, acknowledge] = useState(0);
  React.useEffect(() => {
    if (!savedAt) return;
    const timer = setTimeout(() => acknowledge(0), 3200);
    return () => clearTimeout(timer);
  }, [savedAt]);
  const [rooms, setRooms] = useState<Room[]>([]),
    [drafts, setDrafts] = useState<Draft[]>([]),
    [data, stats] = useState<Data>(),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [edit, open] = useState<EditorItem>();
  const dashboard = tab === "Dashboard",
    profile = tab === "Profile",
    classes = tab === "Classes" && !detail,
    quiz = tab === "Assessments" || section === "Assessments";
  const current = detail
    ? rooms.find((x) => x.id === roomId)
    : rooms.find((x) => x.id === selected) || rooms[0];
  // Put the record opened from search first without changing the stored order.
  const r = React.useMemo(() => {
    if (!current || !target) return current;
    function firstMatch<T extends { id: string }>(items: T[]) {
      const i = items.findIndex((item) => item.id === target);
      return i <= 0
        ? items
        : [items[i], ...items.slice(0, i), ...items.slice(i + 1)];
    }
    switch (section) {
      case "Students":
      case "Grades":
        return { ...current, members: firstMatch(current.members) };
      case "Assessments":
        return { ...current, quizzes: firstMatch(current.quizzes) };
      case "Lessons":
        return { ...current, lessons: firstMatch(current.lessons) };
      case "Activities":
        return { ...current, tasks: firstMatch(current.tasks) };
      case "Rewards":
        return {
          ...current,
          rewards: firstMatch(current.rewards),
          claims: firstMatch(current.claims),
        };
      default:
        return current;
    }
  }, [current, target, section]);
  const unavailable =
    r &&
    target &&
    section &&
    !(section === "Attendance"
      ? attendanceTarget(r, target)
      : section === "Rewards"
        ? [...r.rewards, ...r.claims].some((x) => x.id === target)
        : section === "Assessments"
          ? r.quizzes.some((x) => x.id === target)
          : section === "Lessons"
            ? r.lessons.some((x) => x.id === target)
            : section === "Activities"
              ? r.tasks.some(
                  (x) =>
                    x.id === target &&
                    (!student || x.work.some((w) => w.student === student)),
                )
              : r.members.some((x) => x.id === target));
  function visit(
    room: Room,
    section?: Section,
    target?: string,
    student?: string,
  ) {
    select(room.id);
    router.push({
      pathname: "/teaching-class",
      params: { roomId: room.id, section, target, student },
    });
  }
  const [term, setTerm] = useState("All terms"),
    [room, setRoom] = useState("");
  const revision = React.useRef(0);
  const reload = useCallback(async () => {
    const token = ++revision.current;
    if (dashboard) {
      const filters = [
        room && "room=" + encodeURIComponent(room),
        term !== "All terms" && "term=" + encodeURIComponent(term),
      ]
        .filter(Boolean)
        .join("&");
      const [summary, data] = await Promise.all([
        api.call("rooms?summary=1"),
        api.call("analytics/dashboard?" + filters),
      ]);
      if (token !== revision.current) return [];
      setRooms(summary);
      stats(data);
      return [];
    }
    if (profile) {
      if (!admin) profileData((await api.call("workspace?summary=1")).profile);
      return [];
    }
    const [list, workspace] = await Promise.all([
      api.rooms(),
      tab === "Activities"
        ? Promise.resolve({ drafts: [] })
        : api.call("workspace"),
    ]);
    if (token !== revision.current) return [];
    setRooms(list);
    setDrafts(workspace.drafts);
    return workspace.drafts as Draft[];
  }, [admin, tab, room, term]);
  const pending = React.useRef(false);
  const lastRead = React.useRef<{
    load: typeof reload;
    time: number;
    revision: number;
  } | null>(null);
  const refresh = async () => {
    const revision = teachingRevision.current;
    await reload();
    lastRead.current = { load: reload, time: Date.now(), revision };
  };
  const run: Run = async (fn, after) => {
    if (pending.current) return;
    pending.current = true;
    revision.current++;
    wait(true);
    say("");
    try {
      await fn();
      teachingRevision.current++;
      after?.();
      // A confirmed write must not leave the editor ready to submit again
      // when only the follow-up read failed.
      try {
        await refresh();
      } catch (e) {
        say(
          after
            ? "Saved. Reload to see the latest records."
            : (e as Error).message,
        );
      }
    } catch (e) {
      say((e as Error).message);
    } finally {
      pending.current = false;
      wait(false);
    }
  };
  const focused = useIsFocused();
  const setEditing = useContext(SetEditing);
  React.useLayoutEffect(() => {
    if (!focused) return;
    setEditing(!!edit);
    return () => setEditing(false);
  }, [focused, !!edit, setEditing]);
  React.useEffect(() => {
    if (!focused || pending.current) return;
    const last = lastRead.current;
    if (
      last?.load === reload &&
      last.revision === teachingRevision.current &&
      Date.now() - last.time < 5000
    )
      return;
    if (!last) wait(true);
    void refresh()
      .catch((e) => say(e.message))
      .finally(() => {
        if (!pending.current) wait(false);
      });
  }, [focused, reload]);
  React.useEffect(() => {
    if (!focused || edit || profile) return;
    const timer = setInterval(() => {
      if (!pending.current)
        void refresh().catch(() =>
          say("Unable to refresh records. Try again."),
        );
    }, 20000);
    return () => clearInterval(timer);
  }, [focused, edit, profile, reload]);
  const act = (op: string, body: object, after?: () => void) =>
    r && run(() => api.call("rooms/" + r.id + "/" + op, body), after);
  const refreshControl = usePullToRefresh(run);
  const openTab = useOpenTab();
  const navigate = (key: string) => openTab(tabs[key as keyof typeof tabs]);
  const list = quiz || section === "Lessons";
  const source = React.useMemo(
    () =>
      workspaceSearch(
        classes || dashboard ? rooms : [],
        true,
        classes ? "Classes" : "Dashboard",
      ),
    [rooms, classes, dashboard],
  );
  const reviews = React.useMemo(
    () => (dashboard ? reviewItems(rooms) : []),
    [rooms, dashboard],
  );
  function go(record: RecordLink) {
    const { room, id, student } = record;
    const section = recordSection(record);
    const match = rooms.find((x) => x.id === room);
    if (!match) return say("This classroom is no longer available.");
    if (section === "Classes") return visit(match);
    if (section === "Lessons" && id) {
      select(match.id);
      return router.push({
        pathname: "/teaching-lesson",
        params: { roomId: match.id, item: id },
      });
    }
    visit(
      match,
      section === "Redemption requests" ? "Rewards" : section,
      id,
      student,
    );
  }
  const savedDrafts = drafts.filter(
    (d) => d.room === r?.id && d.kind === (quiz ? "quiz" : "lesson"),
  );
  const draftRows =
    list &&
    savedDrafts.map((d) => (
      <Disclosure
        key={d.id}
        title={d.title || "Untitled"}
        detail={availability(d, "Draft")}
      >
        <Button label="Edit draft" onPress={() => open(d)} />
        <VisibilityControls
          item={d}
          noun={quiz ? "assessment" : "lesson"}
          act={(_, payload) =>
            run(() => api.call("editor/visibility", payload))
          }
        />
      </Disclosure>
    ));
  const scroll = usePageScroll(detail ? undefined : tabs[tab], focused);
  React.useEffect(() => {
    if (message) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [message]);
  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.canvas }]}>
      <RequestState.Provider
        value={{ busy, error: message, saved: () => acknowledge(Date.now()) }}
      >
        <KeyboardAvoidingView
          style={s.fill}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {edit ? (
            <Editor
              key={edit.id}
              message={message}
              initial={edit}
              roomName={r?.name || ""}
              busy={busy}
              run={run}
              close={() => open(undefined)}
              reload={reload}
            />
          ) : (
            <>
              <SearchSurface>
                <StickyHeader>
                  {dashboard ? (
                    <>
                      <DashboardHeader
                        user={user}
                        pending={!!reviews.length}
                        selected={review}
                        alerts={() => {
                          reviewing(!review);
                          scroll.current?.scrollTo({ y: 0 });
                        }}
                        profile={() => navigate("Profile")}
                      />
                      <SearchBar
                        source={source}
                        placeholder="Search classes, students, or content"
                        select={go}
                      />
                      {!review && (
                        <Categories
                          instructor
                          go={(key) => {
                            if (key === "Question Banks")
                              return showBanks(true);
                            if (
                              key === "Classes" ||
                              key === "Assessments" ||
                              key === "Activities"
                            ) {
                              if (room) select(room);
                              return navigate(key);
                            }
                            const destination =
                              rooms.find((x) => x.id === room) || r;
                            if (destination) visit(destination, key as Section);
                            else navigate("Classes");
                          }}
                        />
                      )}
                      {banks && <Workspace close={() => showBanks(false)} />}
                    </>
                  ) : (
                    !edit && (
                      <PageHeader
                        title={detail ? section || r?.name || "Classroom" : tab}
                        back={
                          detail
                            ? () =>
                                router.canGoBack()
                                  ? router.back()
                                  : router.replace("/instructor/classes")
                            : undefined
                        }
                      >
                        {detail && !section && !edit && r && (
                          <Invitation r={r} run={run} />
                        )}
                        {detail && !section && !edit && r && (
                          <HeaderButton
                            label="Classroom options"
                            icon={Ellipsis}
                            selected={more}
                            action={() => menu(!more)}
                          />
                        )}
                        {classes && (
                          <ClassroomForm
                            save={(body, done) =>
                              run(async () => {
                                const made = await api.call("rooms", body);
                                select(made.id);
                              }, done)
                            }
                          />
                        )}
                      </PageHeader>
                    )
                  )}
                  {classes && <SearchBar source={source} select={go} />}
                  {dashboard && !review && (
                    <DashboardFilters
                      rooms={rooms}
                      term={term}
                      room={room}
                      filter={(id, t) => {
                        stats(undefined);
                        setRoom(id);
                        setTerm(t);
                      }}
                    />
                  )}
                  {!dashboard && !profile && !classes && r && (
                    <>
                      {!detail &&
                        (rooms.length > 1 ? (
                          <Options
                            items={rooms.map((x, i) => i + 1 + ". " + x.name)}
                            value={rooms.indexOf(r) + 1 + ". " + r.name}
                            set={(value) =>
                              select(rooms[parseInt(value) - 1].id)
                            }
                          />
                        ) : (
                          <Text style={s.note}>{r.name}</Text>
                        ))}
                    </>
                  )}
                </StickyHeader>
                <ScrollView
                  ref={scroll}
                  keyboardShouldPersistTaps="handled"
                  contentInsetAdjustmentBehavior="never"
                  key={
                    detail ? [roomId, section, target, student].join("/") : tab
                  }
                  refreshControl={refreshControl}
                  contentContainerStyle={[
                    s.page,
                    {
                      paddingTop: 12,
                      paddingBottom: edit || detail ? 32 : tabInset + 20,
                    },
                  ]}
                >
                  {busy &&
                    !edit &&
                    (dashboard
                      ? !data
                      : profile
                        ? !details
                        : !rooms.length) && <Skeleton inline />}
                  {!!message && (
                    <View style={{ gap: 8 }}>
                      <Text
                        accessibilityRole="alert"
                        style={{ color: c.danger }}
                      >
                        {message}
                      </Text>
                      {!edit && (
                        <Button
                          label="Reload records"
                          onPress={() => run(async () => {})}
                        />
                      )}
                    </View>
                  )}
                  <View
                    style={{ gap: 12 }}
                    pointerEvents={busy ? "none" : "auto"}
                  >
                    {dashboard && review && (
                      <Review items={reviews} open={go} />
                    )}
                    {dashboard && !review && data && (
                      <Dashboard
                        data={data}
                        go={go}
                        review={() => {
                          reviewing(true);
                          scroll.current?.scrollTo({ y: 0 });
                        }}
                        navigate={(key) => {
                          if (
                            key === "Lessons" ||
                            key === "Students" ||
                            key === "Rewards"
                          ) {
                            const destination =
                              rooms.find((x) => x.id === room) || r;
                            if (destination) visit(destination, key as Section);
                            else navigate("Classes");
                          } else {
                            if (room) select(room);
                            navigate(key);
                          }
                        }}
                      />
                    )}
                    {profile && (
                      <Card title={user}>
                        {admin && (
                          <Text style={s.note}>
                            This account is managed by the server.
                          </Text>
                        )}
                        {!admin && details && (
                          <>
                            <Text style={s.note}>
                              {details.email} · Instructor
                            </Text>
                            <Text style={s.note}>
                              {details.compact ? "Compact" : "Standard"} website
                              navigation
                            </Text>
                            <RecordSheet
                              title="Edit profile"
                              fields={["displayName", "navigation"]}
                              initial={{
                                displayName: details.name,
                                navigation: details.compact
                                  ? "Compact"
                                  : "Standard",
                              }}
                              submit="Save changes"
                              save={({ displayName, navigation }, done) =>
                                run(async () => {
                                  const name = displayName.trim();
                                  await api.call("settings", {
                                    name,
                                    ...(details.compact !==
                                    (navigation === "Compact")
                                      ? { compact: navigation === "Compact" }
                                      : {}),
                                    version: details.version,
                                  });
                                  updateName(name);
                                }, done)
                              }
                            />
                          </>
                        )}
                        <ProfileSettings />
                        <Button
                          label="Sign out"
                          onPress={() =>
                            notify("Sign out?", undefined, [
                              { text: "Cancel" },
                              {
                                text: "Sign out",
                                style: "destructive",
                                onPress: () =>
                                  signOut().catch((e) => say(e.message)),
                              },
                            ])
                          }
                        />
                      </Card>
                    )}
                    {!dashboard && !profile && !edit && (
                      <>
                        {tab === "Assessments" && <Banks />}
                        {!rooms.length && !busy && !message && (
                          <Text style={s.note}>
                            {detail
                              ? "Classroom unavailable."
                              : "Create a classroom in Classes to begin."}
                          </Text>
                        )}
                        {classes && !!rooms.length && (
                          <ClassListings rooms={rooms} visit={visit} />
                        )}
                        {detail && !r && !!rooms.length && (
                          <Text style={s.note}>Classroom unavailable.</Text>
                        )}
                        {unavailable && (
                          <>
                            <Text accessibilityRole="alert" style={s.note}>
                              This record is no longer available.
                            </Text>
                            <Button
                              label="View all"
                              onPress={() =>
                                router.setParams({ target: "", student: "" })
                              }
                            />
                          </>
                        )}
                        {!classes && r && !unavailable && (
                          <View key={r.id} style={{ gap: 12 }}>
                            {detail && !section && (
                              <>
                                {more && (
                                  <>
                                    <ClassroomForm
                                      room={r}
                                      save={(body, done) =>
                                        act("rename", body, done)
                                      }
                                    />
                                    <Button
                                      label="Delete classroom"
                                      destructive
                                      onPress={() =>
                                        notify(
                                          "Delete this classroom?",
                                          "This removes its student roster, lessons, assessments, activities, attendance, and attached files.",
                                          [
                                            { text: "Cancel", style: "cancel" },
                                            {
                                              text: "Delete classroom",
                                              style: "destructive",
                                              onPress: () =>
                                                act("deleteClass", {}, () => {
                                                  select("");
                                                  router.replace(
                                                    "/instructor/classes",
                                                  );
                                                }),
                                            },
                                          ],
                                        )
                                      }
                                    />
                                  </>
                                )}
                                <ClassroomOverview
                                  room={r}
                                  instructor
                                  go={(name) => visit(r, name)}
                                />
                              </>
                            )}
                            {detail && section && section !== "Attendance" && (
                              <Text style={s.note}>{r.name}</Text>
                            )}
                            {(section === "Students" ||
                              section === "Grades") && (
                              <People
                                r={r}
                                act={act}
                                grades={section === "Grades"}
                                target={target}
                              />
                            )}
                            {section === "Rewards" && (
                              <Rewards r={r} act={act} target={target} />
                            )}
                            {section === "Attendance" && (
                              <Attendance
                                target={target}
                                room={r}
                                rooms={rooms}
                                busy={busy}
                                act={act}
                                toTop={() =>
                                  scroll.current?.scrollTo({
                                    y: 0,
                                    animated: false,
                                  })
                                }
                                chooseRoom={(id) => {
                                  select(id);
                                  router.setParams({ roomId: id, target: "" });
                                }}
                              />
                            )}
                            {(tab === "Activities" ||
                              section === "Activities") && (
                              <Activities
                                student={student}
                                r={r}
                                act={act}
                                run={run}
                                target={target}
                              />
                            )}
                            {list && (
                              <>
                                <Button
                                  label={
                                    quiz ? "Create assessment" : "New lesson"
                                  }
                                  onPress={() =>
                                    open({
                                      id: randomUUID(),
                                      room: r.id,
                                      kind: quiz ? "quiz" : "lesson",
                                      title: "",
                                      version: 0,
                                      ...(quiz
                                        ? {
                                            questions: [],
                                            type: "Quiz",
                                            minutes: "60",
                                            seconds: "600",
                                            pass: "50",
                                          }
                                        : { body: "" }),
                                    })
                                  }
                                />
                                {!target && draftRows}
                                {!savedDrafts.length &&
                                  !(quiz ? r.quizzes : r.lessons).length && (
                                    <Text style={s.note}>
                                      {quiz
                                        ? "No assessments yet."
                                        : "No lessons yet."}
                                    </Text>
                                  )}
                                <Published
                                  target={target}
                                  edit={open}
                                  r={r}
                                  act={act}
                                  run={run}
                                  quiz={quiz}
                                />
                                {!!target && draftRows}
                              </>
                            )}
                          </View>
                        )}
                      </>
                    )}
                  </View>
                </ScrollView>
              </SearchSurface>
            </>
          )}
        </KeyboardAvoidingView>
        {!!savedAt && !message && (
          <View
            pointerEvents="none"
            style={{
              alignSelf: "center",
              position: "absolute",
              bottom: detail ? 36 : tabInset + 16,
              paddingHorizontal: 20,
              paddingVertical: 12,
              backgroundColor: c.ink,
              borderRadius: 24,
            }}
          >
            <Text accessibilityRole="alert" style={{ color: c.canvas }}>
              Changes saved
            </Text>
          </View>
        )}
      </RequestState.Provider>
    </SafeAreaView>
  );
}
