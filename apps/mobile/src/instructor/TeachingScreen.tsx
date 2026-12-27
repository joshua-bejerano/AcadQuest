import type { QuickAction } from "../QuickActions";
import { shareInvitation } from "./Invitation";
import { Clay } from "../Category";
import { useDockInset } from "../GlassDock";
import {
  dashboardLinks,
  quickActions,
} from "../../../../packages/shared/instructor";
import { DetailAction } from "../Details";
import { SectionHeading, LessonRail, Listings } from "../../Discovery";
import { Shortcuts } from "../Shortcuts";
import { Ellipsis, FileText, Layers, Users, Gift } from "lucide-react-native";
import {
  matchesType,
  assessmentType,
  assessmentLabel,
} from "../../../../packages/shared/navigation";
import { openResult } from "../SearchResults";
import { SearchBar, SearchSurface, serverSearch } from "../Search";
import {
  workspaceSearch,
  reviewItems,
  attendanceTarget,
  recordSection,
  type RecordLink,
} from "../../../../packages/shared/search";
import { useDialog } from "../Sheet";
import { Invitation } from "./Invitation";
import { RequestState } from "./RecordSheet";
import {
  ClassroomOverview,
  Disclosure,
  sections,
  type Section,
} from "../Classroom";
import {
  DashboardHeader,
  StickyHeader,
  HeaderButton,
  PageHeader,
} from "../Headers";
import { ClassListings, Review } from "./Review";
import { VisibilityControls, availability } from "./Visibility";
import { Text } from "../../Type";
import React, { useState, useContext, useCallback } from "react";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { View, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { randomUUID } from "expo-crypto";
import { api, SessionContext } from "../session";
import { s, palette as c, Skeleton } from "../../ui";
import { useOpenTab, usePageScroll } from "../../navigation";

import type { Room } from "../../../../packages/shared";
import type {
  Draft,
  Dashboard as Data,
} from "../../../../packages/shared/teaching";
import { Button, Card, Options, usePullToRefresh, type Run } from "../controls";
import { ProfileSettings } from "../ProfileSettings";
import { Workspace } from "./Banks";
import { Analytics, AnalyticsFilters } from "./Dashboard";
import {
  Activities,
  ActivityForm,
  ClassroomForm,
  People,
  Published,
  Rewards,
} from "./Management";
import { Editor, type EditorItem } from "./Editor";
import { Attendance } from "./Attendance";
const tabs = {
  Dashboard: "/instructor",
  Analytics: "/instructor/analytics",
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
  const dock = useDockInset();
  const notify = useDialog();
  const {
    roomId,
    section: route,
    type,
    view,
    compose,
    target,
    student,
  } = useLocalSearchParams<{
    roomId?: string;
    section?: string;
    type?: string;
    view?: string;
    compose?: string;
    target?: string;
    student?: string;
  }>();
  const section =
    route && Object.hasOwn(sections, route) ? (route as Section) : undefined;
  const kind = tab === "Assessments" ? assessmentType(type) : undefined;
  const [review, reviewing] = useState(false),
    [more, menu] = useState(false);
  const {
    user,
    selected,
    select,

    teachingRevision,
  } = useContext(SessionContext)!;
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
    analytics = tab === "Analytics",
    profile = tab === "Profile",
    classes = tab === "Classes" && !detail,
    quiz = tab === "Assessments" || section === "Assessments";
  const current =
    detail && roomId
      ? rooms.find((x) => x.id === roomId)
      : rooms.find((x) => x.id === selected) || rooms[0];
  // Put the record opened from search first without changing the stored order.
  const r = React.useMemo(() => {
    if (current && kind)
      return {
        ...current,
        quizzes: current.quizzes.filter((item) => matchesType(item, kind)),
      };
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
  }, [current, target, section, kind]);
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
      const summary = await api.call("rooms?summary=1");
      if (token === revision.current) setRooms(summary);
      return [];
    }
    if (analytics) {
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
  }, [tab, room, term]);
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

  const banks = tab === "Assessments" && view === "banks" && !edit;
  const focused = useIsFocused();
  React.useEffect(() => {
    if (!focused || banks || pending.current) return;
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
  }, [focused, banks, reload]);
  React.useEffect(() => {
    if (!focused || banks || edit || profile) return;
    const timer = setInterval(() => {
      if (!pending.current)
        void refresh().catch(() =>
          say("Unable to refresh records. Try again."),
        );
    }, 20000);
    return () => clearInterval(timer);
  }, [focused, banks, edit, profile, reload]);
  const act = (op: string, body: object, after?: () => void) =>
    r && run(() => api.call("rooms/" + r.id + "/" + op, body), after);
  function classActions(room: Room): QuickAction[] {
    if (!api.isTeacher() || room.owner !== api.profile()?.id) return [];
    return [
      {
        label: "Share invitation",
        icon: "square.and.arrow.up",
        run: () => void shareInvitation(room).catch((e) => say(e.message)),
      },
      {
        label: "Students",
        icon: "person.2",
        run: () => visit(room, "Students"),
      },
      {
        label: "Delete classroom",
        icon: "trash",
        confirmation:
          "This removes the roster, lessons, assessments, activities, attendance and files for " +
          room.name +
          ".",
        run: () =>
          void run(
            () => api.call("rooms/" + room.id + "/deleteClass", {}),
            () => {
              if (selected === room.id) select("");
            },
          ),
      },
    ];
  }
  const refreshControl = usePullToRefresh(run);
  const openTab = useOpenTab();
  const navigate = (key: string) => openTab(tabs[key as keyof typeof tabs]);
  const list = quiz || section === "Lessons";
  const source = React.useMemo(
    () =>
      workspaceSearch(
        profile ? [] : rooms,
        true,
        classes ? "Classes" : "Dashboard",
      ),
    [rooms, classes, profile],
  );
  const workspace = React.useMemo(
    () => (classes ? workspaceSearch(rooms, true) : undefined),
    [classes, rooms],
  );
  const reviews = React.useMemo(
    () => (dashboard || analytics ? reviewItems(rooms) : []),
    [rooms, dashboard, analytics],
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
  function createMaterial() {
    if (!r) return;
    open({
      id: randomUUID(),
      room: r.id,
      kind: quiz ? "quiz" : "lesson",
      title: "",
      version: 0,
      ...(quiz
        ? {
            questions: [],
            type: kind || "Quiz",
            minutes: "60",
            seconds: "600",
            pass: "50",
          }
        : { body: "" }),
    });
  }
  React.useEffect(() => {
    if (!focused || !detail || !r || !list || compose !== "new" || edit) return;
    router.setParams({ compose: "" });
    createMaterial();
  }, [focused, detail, r?.id, list, compose, edit]);
  const createClass = (body: object, done: () => void) =>
    run(async () => {
      const made = await api.call("rooms", body);
      select(made.id);
    }, done);
  function shortcut(name: string) {
    if (name === "Question Banks")
      return openTab("/instructor/assessments?view=banks&type=");
    if (name === "Assessments")
      return openTab("/instructor/assessments?view=&type=");
    if (Object.hasOwn(tabs, name)) return navigate(name);
    if (!r) return navigate("Classes");
    if (name === "New lesson" || name === "Create assessment") {
      return router.push({
        pathname: "/teaching-class",
        params: {
          roomId: r.id,
          section: name === "New lesson" ? "Lessons" : "Assessments",
          compose: "new",
        },
      });
    }
    visit(r, name as Section);
  }
  const savedDrafts = drafts.filter(
    (d) =>
      d.room === r?.id &&
      matchesType(d, kind) &&
      d.kind === (quiz ? "quiz" : "lesson"),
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
  const scroll = usePageScroll(
    detail ? undefined : tabs[tab],
    focused,
    banks ? view : kind,
  );
  React.useEffect(() => {
    if (message) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [message]);
  React.useEffect(() => {
    if (dashboard && view === "review") {
      reviewing(true);
      router.setParams({ view: "" });
      scroll.current?.scrollTo({ y: 0 });
    }
  }, [view, dashboard]);
  const [raised, raise] = useState(false);
  const hero = !!(
    detail &&
    !section &&
    r &&
    !message &&
    !unavailable &&
    !edit &&
    !more
  );
  if (banks)
    return <Workspace inline close={() => router.setParams({ view: "" })} />;
  const classPicker =
    r &&
    (rooms.length > 1 ? (
      <Options
        items={rooms.map((x, i) => i + 1 + ". " + x.name)}
        value={rooms.findIndex((x) => x.id === r.id) + 1 + ". " + r.name}
        set={(label) => select(rooms[parseInt(label) - 1].id)}
      />
    ) : (
      <Text style={s.note}>{r.name}</Text>
    ));
  return (
    <SafeAreaView
      edges={hero ? ["left", "right"] : ["top", "left", "right"]}
      style={[s.fill, { backgroundColor: c.canvas }]}
    >
      <RequestState.Provider
        value={{ busy, error: message, saved: () => acknowledge(Date.now()) }}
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
              <StickyHeader overlay={hero} raised={raised}>
                {!detail ? (
                  <>
                    {!profile && (
                      <DashboardHeader
                        user={user}
                        pending={!!reviews.length}
                        selected={review}
                        alerts={() => {
                          if (dashboard || analytics) {
                            reviewing(!review);
                            scroll.current?.scrollTo({ y: 0 });
                          } else openTab("/instructor?view=review");
                        }}
                        profile={() => navigate("Profile")}
                      />
                    )}
                    <SearchBar
                      workspace={workspace}
                      source={profile ? serverSearch : source}
                      placeholder={
                        classes ? "Search classes" : "Search AcadQuest"
                      }
                      select={profile ? (item) => openResult(item, true) : go}
                    />
                  </>
                ) : (
                  <PageHeader
                    category={section || "Classes"}
                    title={
                      hero && !raised ? "" : section || r?.name || "Classroom"
                    }
                    back={() =>
                      router.canGoBack()
                        ? router.back()
                        : router.replace("/instructor/classes")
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
                  </PageHeader>
                )}
              </StickyHeader>
              <ScrollView
                ref={scroll}
                onScroll={
                  hero
                    ? (e) => raise(e.nativeEvent.contentOffset.y > 24)
                    : undefined
                }
                scrollEventThrottle={32}
                keyboardShouldPersistTaps="handled"
                contentInsetAdjustmentBehavior="never"
                key={
                  detail ? [roomId, section, target, student].join("/") : tab
                }
                refreshControl={refreshControl}
                contentContainerStyle={[
                  s.page,
                  {
                    ...(profile ? { paddingHorizontal: 24 } : {}),
                    paddingTop: hero ? 0 : 16,
                    paddingBottom: dock + 32,
                  },
                ]}
              >
                {!detail && !dashboard && !profile && (
                  <View style={s.row}>
                    <Text accessibilityRole="header" style={[s.title, s.fill]}>
                      {kind ? assessmentLabel(kind) : tab}
                    </Text>
                    {classes && <ClassroomForm save={createClass} />}
                  </View>
                )}
                {analytics && !review && (
                  <AnalyticsFilters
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
                {!analytics &&
                  !dashboard &&
                  !profile &&
                  !classes &&
                  !detail &&
                  classPicker}
                {busy &&
                  !edit &&
                  (analytics ? !data : !profile && !rooms.length) && (
                    <Skeleton inline />
                  )}
                {!!message && (
                  <View style={{ gap: 8 }}>
                    <Text accessibilityRole="alert" style={{ color: c.danger }}>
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
                  style={{ gap: 20 }}
                  pointerEvents={busy ? "none" : "auto"}
                >
                  {(dashboard || analytics) && review && (
                    <Review items={reviews} open={go} />
                  )}
                  {dashboard && !review && (!busy || !!rooms.length) && (
                    <Shortcuts
                      feed={
                        rooms.length === 0 ? (
                          <View style={{ alignItems: "center" }}>
                            <Clay name="school" size={96} />
                          </View>
                        ) : (
                          <>
                            <View style={{ gap: 6 }}>
                              <SectionHeading
                                title="Your classrooms"
                                open={() => navigate("Classes")}
                              />
                              <Listings
                                items={rooms.slice(0, 8).map((room) => ({
                                  id: room.id,
                                  actions: classActions(room),
                                  name: room.name,
                                  title: room.name,
                                  detail: [
                                    room.section,
                                    room.semester,
                                    room.year,
                                  ]
                                    .filter(Boolean)
                                    .join(" · "),
                                  open: () => visit(room),
                                  status:
                                    room.members.filter((x) => x.active)
                                      .length + " enrolled",
                                }))}
                              />
                            </View>
                            <LessonRail
                              rooms={rooms}
                              visit={(room, id) =>
                                go({ room: room.id, id, section: "Lessons" })
                              }
                            />
                          </>
                        )
                      }
                      links={dashboardLinks(!!r)}
                      visit={shortcut}
                      context={classPicker}
                    >
                      {quickActions.map(([key, label, action]) => {
                        if (action === "New classroom")
                          return (
                            <ClassroomForm
                              key={action}
                              shortcut
                              save={createClass}
                            />
                          );
                        if (!r) return null;
                        if (action === "New activity")
                          return (
                            <ActivityForm key={action} shortcut act={act} />
                          );
                        return (
                          <Button
                            key={action}
                            label={label}
                            icon={{ FileText, Layers, Gift, Users }[key]}
                            onPress={() => shortcut(action)}
                          />
                        );
                      })}
                    </Shortcuts>
                  )}
                  {analytics && !review && data && (
                    <Analytics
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
                  {profile && <ProfileSettings />}
                  {!analytics && !dashboard && !profile && !edit && (
                    <>
                      {tab === "Assessments" && (
                        <Button
                          label="Question Banks"
                          onPress={() => router.setParams({ view: "banks" })}
                        />
                      )}
                      {!rooms.length && !busy && !message && (
                        <View style={{ alignItems: "center", gap: 12 }}>
                          <Clay name="school" size={88} />
                          <Text style={s.note}>
                            {detail
                              ? "Classroom unavailable."
                              : "Create a classroom in Classes to begin."}
                          </Text>
                        </View>
                      )}
                      {classes && !!rooms.length && (
                        <ClassListings
                          rooms={rooms}
                          visit={visit}
                          actions={classActions}
                        />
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
                          {(section === "Students" || section === "Grades") && (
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
                                primary
                                label={
                                  quiz ? "Create assessment" : "New lesson"
                                }
                                onPress={createMaterial}
                              />
                              {!target && draftRows}
                              {!savedDrafts.length &&
                                !(quiz ? r.quizzes : r.lessons).length && (
                                  <Text style={s.note}>
                                    {quiz
                                      ? kind
                                        ? "No " +
                                          assessmentLabel(kind).toLowerCase() +
                                          " yet."
                                        : "No assessments yet."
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
              {hero && r && (
                <DetailAction
                  summary={
                    r.members.filter((x) => x.active).length + " enrolled"
                  }
                  detail={
                    r.lessons.length +
                    (r.lessons.length === 1 ? " lesson" : " lessons")
                  }
                  label="View lessons"
                  onPress={() => visit(r, "Lessons")}
                />
              )}
            </SearchSurface>
          </>
        )}

        {!!savedAt && !message && (
          <View
            pointerEvents="none"
            style={{
              alignSelf: "center",
              position: "absolute",
              bottom: 12,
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
