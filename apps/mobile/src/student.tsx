import { SearchBar, SearchSurface } from "./Search";
import {
  workspaceSearch,
  type Destination,
} from "../../../packages/shared/search";
import { useDialog } from "./Sheet";
import { QuizAttempt } from "./QuizAttempt";
import {
  Categories,
  ClassFilters,
  Listings,
  Photo,
  classroom,
} from "../Discovery";
import { Text } from "../Type";
import { MaterialLink, MaterialPicker } from "./MaterialPicker";
import {
  displayTime,
  statusOf,
  windowLabel,
  localTime,
} from "../../../packages/shared/access";
import { type Change, withFile } from "../../../packages/shared/uploads";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { tabInset, useOpenTab, usePageScroll } from "../navigation";
import {
  Art,
  Skeleton,
  GradeLine,
  RewardLine,
  BrandMark,
  Row,
  Segments,
  s,
  palette as c,
  StatePanel,
} from "../ui";
import {
  StickyHeader,
  DashboardHeader,
  HeaderButton,
  PageHeader,
} from "./Headers";
import { ClassroomOverview } from "./Classroom";
import { Credentials } from "./Credentials";
import { JoinClass } from "./JoinClass";
import { Input, Button, usePullToRefresh } from "./controls";
import { LessonDocument } from "./LessonDocument";
import {
  Plus,
  Info,
  ChevronDown,
  History,
  ChartNoAxesColumn,
  ChevronRight,
  Layers,
  BookOpen,
  ListChecks,
  UserRound,
  Bell,
  Circle,
  CircleCheck,
  ClipboardList,
  GraduationCap,
  FileText,
  FileType2,
  Coins,
  Ticket,
} from "lucide-react-native";
import Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import {
  View,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, SessionContext } from "./session";
import { ProfileSettings } from "./ProfileSettings";
import { wallet, type Room } from "../../../packages/shared/index";

const paths = {
  Home: "/",
  "All Lessons": "/all-lessons",
  Classes: "/classes",
  "Join a Class": "/join-a-class",
  "Personal Information": "/personal-information",
  About: "/about",
  Profile: "/profile",
  Tasks: "/tasks",
  Alerts: "/alerts",
  "My Grades": "/my-grades",
  Classroom: "/classroom",
  Students: "/students",
  "Class rewards": "/class-rewards",
  Lessons: "/lessons",
  Assessments: "/assessments",
  Activities: "/activities",
  Lesson: "/lesson",
  Grades: "/grades",
  Quiz: "/quiz",
  Activity: "/activity",
  "Reward Details": "/reward-details",
  Rewards: "/rewards",
} as const;
type Screen = keyof typeof paths;
const searchPages: Partial<Record<Destination["section"], Screen>> = {
  Classes: "Classroom",
  Lessons: "Lesson",
  Assessments: "Quiz",
  Activities: "Activity",
  Rewards: "Reward Details",
};

export function StudentScreen({ page }: { page: Screen }) {
  const notify = useDialog();
  const {
    user,
    signOut,
    rooms,
    selected,
    select,
    busy,
    message,
    say,
    loading,
    status,
    filter,
    market,
    switchMarket,
    run,
  } = React.useContext(SessionContext)!;
  const { item = "", roomId } = useLocalSearchParams<{
    item?: string;
    roomId?: string;
  }>();
  const detail = !["Home", "Classes", "Tasks", "Rewards", "Profile"].includes(
    page,
  );
  const [fields, set] = useState<Record<string, string>>({}),
    [now, tick] = useState(Date.now()),
    [step, move] = useState(0);
  const [choose, choosing] = useState(false);
  const [membership, setMembership] = useState("All");
  const [lessonFilter, setLessons] = useState("All");
  const active = rooms.filter((x) => x.members[0]?.active);
  const r = roomId
    ? active.find((x) => x.id === roomId)
    : active.find((x) => x.id === selected) || active[0];
  const balance = r
    ? wallet(r, r.members[0].id)
    : { available: 0, earned: 0, reserved: 0, spent: 0, balance: 0 };
  function open(screen: string, id = "", room = r) {
    say("");
    if (room && room.id !== selected) select(room.id);
    router.push({
      pathname: paths[screen as Screen],
      params: { item: id, roomId: room?.id },
    });
  }
  const [fileIssue, warnFile] = useState(""),
    [attachment, attach] = useState<Change>(),
    [editing, editWork] = useState(false),
    [progress, updateProgress] = useState(0);
  const unsavedAnswer =
    page === "Activity" && (attachment !== undefined || !!fields[item]?.trim());
  const focused = useIsFocused();
  const refreshControl = usePullToRefresh(run);
  const openTab = useOpenTab();
  const scroll = usePageScroll(detail ? undefined : paths[page], focused);
  const current =
    page === "Lesson"
      ? r?.lessons.find((x) => x.id === item)
      : page === "Activity"
        ? r?.tasks.find((x) => x.id === item)
        : undefined;
  const accessible = current && statusOf(current, now) === "Available";
  useEffect(() => {
    if (focused && accessible) void run(async () => {});
  }, [item, focused, accessible]);
  function leave() {
    say("");
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }
  function back() {
    if (!unsavedAnswer) return leave();
    if (busy) return;
    notify("Discard your answer?", "Your work has not been submitted.", [
      { text: "Keep writing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: leave },
    ]);
  }
  function navigate(x: string) {
    say("");
    if (detail && router.canDismiss()) router.dismissAll();
    if (page !== x) openTab(paths[x as Screen]);
  }

  useEffect(() => {
    if (!focused || !unsavedAnswer) return;
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => handler.remove();
  }, [focused, unsavedAnswer, busy]);
  useEffect(() => {
    if (!focused) return;
    tick(Date.now());
    if (
      ![
        "Lesson",
        "Lessons",
        "Activity",
        "Quiz",
        "Tasks",
        "Home",
        "Assessments",
        "Alerts",
      ].includes(page)
    )
      return;
    const timer = setInterval(
      () => tick(Date.now()),
      page === "Quiz" ? 1000 : 30000,
    );
    return () => clearInterval(timer);
  }, [page, focused]);
  const act = (op: string, id: string, data = {}, after?: () => void) =>
    r &&
    run(() => api.call("rooms/" + r.id + "/" + op, { id, ...data }), after);
  function button(
    label: string,
    onPress: () => void,
    primary = true,
    disabled = false,
  ) {
    return (
      <Button {...{ label, onPress, primary }} disabled={busy || disabled} />
    );
  }
  const group = (
    children: React.ReactNode,
    empty?: [typeof BookOpen, string, string],
  ) =>
    React.Children.count(children) ? (
      <View style={s.group}>{children}</View>
    ) : (
      <StatePanel
        empty={
          empty || [
            GraduationCap,
            "No grades yet",
            "Submitted work and assessment results will appear here.",
          ]
        }
        retry={() => run(async () => {})}
      />
    );
  const heading = (x: string) => <Text style={s.heading}>{x}</Text>;
  const note = (x: string) => <Text style={s.note}>{x}</Text>;
  const jobs = active.flatMap((room) => [
    ...room.quizzes.map((q) => {
      const a = room.attempts.find((x) => x.quiz === q.id);
      return {
        room,
        id: q.id,
        title: q.title,
        kind: "Quiz",
        state:
          a?.score !== undefined
            ? "Completed"
            : (a?.until ?? q.end) <= now
              ? "Overdue"
              : a
                ? "In progress"
                : "Upcoming",
        due: a?.until ?? q.end,
        detail: localTime(a?.until ?? q.end).slice(5, 10),
        access: statusOf(q, now),
      };
    }),
    ...room.tasks.map((t) => ({
      room,
      id: t.id,
      title: t.title,
      kind: "Activity",
      due: t.due || t.end || 0,
      access: statusOf(t, now),
      state: t.work.length
        ? "Completed"
        : statusOf(t, now) === "Closed" || (t.due && t.due <= now)
          ? "Overdue"
          : "Upcoming",
      detail: t.work.length
        ? "Submitted"
        : t.due
          ? localTime(t.due).slice(5, 10)
          : "Activity",
    })),
  ]);
  const upcoming = jobs
    .filter((x) => x.state === "Upcoming")
    .sort((a, b) => (a.due || Infinity) - (b.due || Infinity));
  const endOfWeek = new Date(localTime(now).slice(0, 10) + "T00:00:00Z");
  endOfWeek.setUTCDate(
    endOfWeek.getUTCDate() + ((7 - endOfWeek.getUTCDay()) % 7),
  );
  const sunday = endOfWeek.toISOString().slice(0, 10);
  const today = (d: number) =>
    localTime(d).slice(0, 10) === localTime(now).slice(0, 10);
  const jobRows = (list: typeof jobs) =>
    group(
      list.map((x) => (
        <Pressable
          accessibilityRole="button"
          key={x.id}
          style={[
            s.row,
            { padding: 12, borderBottomWidth: 0.5, borderColor: c.line },
          ]}
          onPress={() => open(x.kind, x.id, x.room)}
        >
          {page === "Home" ? (
            <FileText color={c.muted} size={22} />
          ) : x.state === "Completed" ? (
            <CircleCheck color={c.success} />
          ) : (
            <Circle
              color={x.state === "Overdue" ? c.danger : c.tertiary}
              size={20}
            />
          )}
          <View style={s.fill}>
            <Text style={[s.label, { fontSize: 16 }]} numberOfLines={2}>
              {x.title}
            </Text>
            <Text style={[s.note, { fontSize: 13 }]} numberOfLines={1}>
              {x.room.name} · {x.access}
            </Text>
          </View>
          {!!x.due && (
            <Text
              style={{
                fontSize: 13,
                color:
                  x.state === "Overdue"
                    ? c.danger
                    : today(x.due)
                      ? c.pressed
                      : c.muted,
              }}
              numberOfLines={1}
            >
              {today(x.due) ? "Today" : x.detail}
            </Text>
          )}
          <ChevronRight size={16} color={c.tertiary} />
        </Pressable>
      )),
      page === "Alerts"
        ? [
            ListChecks,
            "You’re caught up",
            "Upcoming assignments will appear here.",
          ]
        : [
            ClipboardList,
            "No activities yet",
            "Your instructor’s assignments will appear here.",
          ],
    );
  const classes = (list: Room[]) => (
    <Listings
      vertical={page === "Classes"}
      items={list.map((x) =>
        classroom(
          x,
          x.members[0].active ? () => open("Classroom", "", x) : undefined,
          page === "Classes",
        ),
      )}
    />
  );
  const section = (title: string, fn: () => void) => (
    <View style={[s.row, { justifyContent: "space-between" }]}>
      <Text style={[s.heading, s.fill]}>{title}</Text>
      <Pressable accessibilityRole="button" hitSlop={10} onPress={fn}>
        <Text
          style={{
            fontSize: 14,
            color: c.ink,
            textDecorationLine: "underline",
          }}
        >
          See all
        </Text>
      </Pressable>
    </View>
  );
  const lessons = active.flatMap((room) =>
    room.lessons.map((l) => ({ room, l })),
  );
  const lessonRows = (list: typeof lessons) =>
    group(
      list.map(({ room, l }) => (
        <Row
          key={l.id}
          icon={/\.docx$/i.test(l.fileName || "") ? FileType2 : FileText}
          selected={
            !l.done.length && room.lessons.find((y) => !y.done.length) === l
          }
          title={l.title}
          detail={[
            page === "Lessons" ? "" : room.name,
            l.term,
            l.done.length ? "Completed" : windowLabel(l, now),
          ]
            .filter(Boolean)
            .join(" · ")}
          description={l.body}
          open={() => open("Lesson", l.id, room)}
        />
      )),
      lessonFilter === "All"
        ? [
            BookOpen,
            "No lessons yet",
            "Lessons will appear here once your instructor publishes them.",
          ]
        : [
            BookOpen,
            "No matching lessons",
            "Choose All to see every lesson in this classroom.",
          ],
    );
  const source = React.useMemo(
    () =>
      workspaceSearch(
        page === "Home" || page === "Classes" ? rooms : [],
        false,
        page === "Classes" ? "Classes" : "Dashboard",
      ),
    [rooms, page],
  );
  const searchBox = (
    <SearchBar
      source={source}
      placeholder={
        page === "Home" ? "Search classes, lessons, or tasks" : "Search classes"
      }
      select={({ section, id, room }) => {
        const destination = active.find((x) => x.id === room);
        if (!destination) return say("This classroom is no longer available.");
        const screen = searchPages[section];
        if (screen) open(screen, id, destination);
      }}
    />
  );
  const next = lessons.filter(
    ({ l }) => !l.done.length && statusOf(l, now) === "Available",
  );
  const hasAlerts =
    upcoming.length > 0 ||
    next.length > 0 ||
    jobs.some((x) => x.state === "In progress") ||
    active.some((x) => x.claims.some((y) => y.status === "approved"));
  function content() {
    switch (page) {
      case "Home": {
        const shelf = (kind: string) => (
          <Listings
            empty={
              kind === "Quiz"
                ? "No upcoming assessments."
                : "No activities due yet."
            }
            items={upcoming
              .filter((x) => x.kind === kind)
              .map((x) => ({
                id: x.id,
                title: x.title,
                name: x.title,
                detail: x.room.name + " · " + x.detail,
                open: () => open(kind, x.id, x.room),
              }))}
          />
        );
        return (
          <>
            {!r ? (
              <View style={{ gap: 16 }}>
                <Photo name="campus" ratio={2} />
                <Text style={s.heading}>
                  {rooms.length
                    ? "Waiting for approval"
                    : "Join your first class"}
                </Text>
                <Text style={s.body}>
                  {rooms.length
                    ? "Your lessons and assignments will appear once your instructor approves your request."
                    : "Use the invitation code from your instructor to access lessons, assignments and rewards."}
                </Text>
                {button(rooms.length ? "View requests" : "Join a Class", () =>
                  rooms.length ? navigate("Classes") : open("Join a Class"),
                )}
              </View>
            ) : (
              <>
                {section("Continue learning", () => open("All Lessons"))}
                {next.length ? (
                  <Listings
                    items={next.map(({ room, l }) => ({
                      id: l.id,
                      title: l.title,
                      name: l.title,
                      detail: room.name,
                      open: () => open("Lesson", l.id, room),
                    }))}
                  />
                ) : (
                  note("You're caught up.")
                )}
                {section("My classes", () => navigate("Classes"))}
                {classes(active)}
                {section("Upcoming assessments", () => {
                  filter("Upcoming");
                  navigate("Tasks");
                })}
                {shelf("Quiz")}
                {section("Upcoming activities", () => {
                  filter("Upcoming");
                  navigate("Tasks");
                })}
                {shelf("Activity")}
                {section("Available rewards", () => {
                  switchMarket("Available");
                  navigate("Rewards");
                })}
                <Listings
                  empty="Rewards will appear here when your instructor offers them."
                  items={active.flatMap((room) =>
                    room.rewards.map((x) => ({
                      id: x.id,
                      name: x.title,
                      title: x.title,
                      detail: room.name + " · " + x.cost + " points",
                      open: () => open("Reward Details", x.id, room),
                    })),
                  )}
                />
              </>
            )}
          </>
        );
      }
      case "All Lessons":
        return lessonRows(lessons);
      case "Classes":
        return (
          <>
            {!rooms.length ? (
              <View
                style={{ alignItems: "center", gap: 8, paddingVertical: 20 }}
              >
                <Text style={s.label}>No classrooms yet</Text>
                <Text style={s.note}>
                  Ask your instructor for an invitation code.
                </Text>
              </View>
            ) : (
              classes(
                rooms.filter(
                  (x) =>
                    !rooms.some((x) => !x.members[0].active) ||
                    membership === "All" ||
                    x.members[0].active === (membership === "Enrolled"),
                ),
              )
            )}
          </>
        );
      case "Join a Class":
        return <JoinClass done={() => navigate("Classes")} />;
      case "Personal Information":
        return group(<Row icon={UserRound} title={user} detail="Student" />);
      case "About":
        return group(
          <View style={[s.row, { padding: 16 }]}>
            <BrandMark />
            <View style={s.fill}>
              <Text style={s.label}>AcadQuest</Text>
              {note("Student application · " + Constants.expoConfig?.version)}
            </View>
          </View>,
        );
      case "Profile":
        return (
          <>
            <View style={[s.row, s.group, { padding: 20, gap: 16 }]}>
              <Text
                style={{
                  fontSize: 24,
                  fontWeight: "600",
                  padding: 15,
                  backgroundColor: c.field,
                  borderRadius: 40,
                }}
              >
                {user
                  .split(" ")
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")}
              </Text>
              <View style={s.fill}>
                <Text style={s.label}>{user}</Text>
                {note("Student")}
              </View>
            </View>
            {group(
              <>
                <Row
                  icon={UserRound}
                  title="Personal Information"
                  open={() => open("Personal Information")}
                />
                <Row
                  icon={Bell}
                  title="Notifications"
                  open={() => open("Alerts")}
                />
                <Row
                  icon={BookOpen}
                  title="My Classes"
                  open={() => navigate("Classes")}
                />
                <Row
                  icon={ChartNoAxesColumn}
                  title="Grades"
                  open={() => open("My Grades")}
                />
                <Row
                  icon={Info}
                  title="About AcadQuest"
                  open={() => open("About")}
                />
              </>,
            )}
            <ProfileSettings />
            <Button
              label="Log Out"
              disabled={busy}
              destructive
              onPress={() =>
                notify("Sign out?", undefined, [
                  { text: "Cancel" },
                  {
                    text: "Sign out",
                    style: "destructive",
                    onPress: async () => {
                      try {
                        await signOut();
                        set({});
                        select("");
                        navigate("Home");
                      } catch {
                        say("Unable to sign out");
                      }
                    },
                  },
                ])
              }
            />
          </>
        );
      case "Tasks":
        return (
          <>
            {!jobs.some((x) => status === "All" || x.state === status) && (
              <View
                style={{ alignItems: "center", gap: 8, paddingVertical: 24 }}
              >
                <Art name="empty" size={64} />
                <Text style={s.label}>
                  {status === "All"
                    ? "No tasks assigned"
                    : "No " + status.toLowerCase() + " tasks"}
                </Text>
                <Text style={s.note}>
                  {status === "All"
                    ? "Assessments and activities will appear here."
                    : "Choose All to see your full task list."}
                </Text>
              </View>
            )}
            {[
              "Today",
              "This Week",
              "Upcoming",
              "In progress",
              "Overdue",
              "Completed",
            ].map((key) => {
              const rows = jobs.filter(
                (x) =>
                  (status === "All" || status === x.state) &&
                  (x.state === "Upcoming" && today(x.due)
                    ? "Today"
                    : x.state === "Upcoming" &&
                        x.due > 0 &&
                        localTime(x.due).slice(0, 10) <= sunday
                      ? "This Week"
                      : x.state) === key,
              );
              return rows.length ? (
                <View key={key} style={{ gap: 12 }}>
                  <Text
                    style={[
                      s.heading,
                      {
                        fontSize: 19,
                        color: key === "Overdue" ? c.danger : c.ink,
                      },
                    ]}
                  >
                    {key}
                  </Text>
                  {jobRows(rows)}
                </View>
              ) : null;
            })}
          </>
        );
      case "Alerts":
        return (
          <>
            {heading("Pending tasks")}
            {jobRows([
              ...jobs.filter((x) => x.state === "In progress"),
              ...upcoming,
            ])}
            {next.length > 0 && (
              <>
                {heading("Lessons to complete")}
                {lessonRows(next)}
              </>
            )}
            {heading("Approved rewards")}
            {group(
              active.flatMap((x) =>
                x.claims
                  .filter((y) => y.status === "approved")
                  .map((y) => (
                    <Row
                      key={y.id}
                      icon={Ticket}
                      title={y.title}
                      detail={x.name}
                      open={() => {
                        switchMarket("Vouchers");
                        open("Class rewards", y.id, x);
                      }}
                    />
                  )),
              ),
              [
                Ticket,
                "No approved rewards",
                "When a request is approved, you can find its voucher here.",
              ],
            )}
          </>
        );
    }
    if (!r)
      return (
        <>
          {roomId && note("This classroom is no longer available.")}
          {button("View classes", () => navigate("Classes"))}
        </>
      );
    const l = r.lessons.find((x) => x.id === item),
      q = r.quizzes.find((x) => x.id === item),
      t = r.tasks.find((x) => x.id === item),
      w = t?.work[0];
    if (
      (page === "Class rewards" &&
        item &&
        market === "Vouchers" &&
        !r.claims.some((x) => x.id === item && x.status === "approved")) ||
      (page === "Quiz" && !q) ||
      (page === "Activity" && !t) ||
      (page === "Lesson" && !l) ||
      (page === "Reward Details" && !r.rewards.some((x) => x.id === item))
    )
      return (
        <StatePanel error="This item is no longer available." retry={back} />
      );
    switch (page) {
      case "My Grades":
        return (
          <>
            {active.map((room) => (
              <GradeLine
                key={room.id}
                room={room}
                open={() => open("Grades", "", room)}
              />
            ))}
          </>
        );
      case "Classroom":
        return (
          <ClassroomOverview
            room={r}
            go={(name) => {
              if (name === "Rewards") {
                switchMarket("Available");
                open("Class rewards");
              } else open(name);
            }}
          />
        );
      case "Students":
        return (
          <>
            {note(r.name)}
            {heading("Merit leaderboard")}
            {note("Total points earned in this class")}
            {r.leaderboard?.map((entry, i) => (
              <View
                key={i}
                style={[
                  s.row,
                  {
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: entry.self ? c.selected : c.paper,
                  },
                ]}
              >
                <Text style={s.note}>{i + 1}</Text>
                <Text style={[s.label, s.fill]}>{entry.name}</Text>
                <Text style={s.label}>{entry.earned} pts</Text>
              </View>
            ))}
          </>
        );
      case "Lessons":
        return (
          <>
            {note(r.name)}

            {lessonRows(
              lessons.filter(
                (x) =>
                  x.room === r &&
                  (lessonFilter === "All" ||
                    !!x.l.done.length === (lessonFilter === "Completed")),
              ),
            )}
          </>
        );
      case "Assessments":
        return (
          <>
            {note(r.name)}
            {group(
              r.quizzes.map((test) => {
                const a = r.attempts.find((x) => x.quiz === test.id);
                return (
                  <Row
                    key={test.id}
                    icon={ClipboardList}
                    title={test.title}
                    detail={
                      (a?.score !== undefined
                        ? "Submitted"
                        : (a?.until ?? test.end) <= now
                          ? "Closed"
                          : a
                            ? "In progress"
                            : test.start && test.start > now
                              ? "Scheduled"
                              : "Available") +
                      " · " +
                      test.seconds +
                      "s" +
                      ((test.questionCount ?? test.questions.length)
                        ? " · " +
                          (test.questionCount ?? test.questions.length) +
                          " questions"
                        : "") +
                      "\nCloses " +
                      displayTime(test.end)
                    }
                    open={() => open("Quiz", test.id)}
                  />
                );
              }),
              [
                ClipboardList,
                "No assessments yet",
                "Published quizzes and exams will appear here.",
              ],
            )}
          </>
        );
      case "Activities":
        return jobRows(
          jobs.filter((x) => x.room === r && x.kind === "Activity"),
        );
      case "Lesson":
        return (
          l && (
            <>
              <Text style={s.title}>{l.title}</Text>
              {note(windowLabel(l, now))}
              {!!l.done.length && note("Completed")}
            </>
          )
        );
      case "Grades":
        return group([
          ...r.attempts
            .filter((x) => x.score !== undefined)
            .map((x) => (
              <Row
                key={x.quiz}
                icon={GraduationCap}
                title={r.quizzes.find((y) => y.id === x.quiz)!.title}
                detail={x.score + " / " + x.order.length}
                open={() => open("Quiz", x.quiz)}
              />
            )),
          ...r.tasks
            .filter((x) => x.work.length)
            .map((x) => (
              <Row
                key={x.id}
                icon={FileText}
                title={x.title}
                detail={
                  x.work[0].grade === undefined
                    ? "Awaiting review"
                    : x.work[0].grade + " / 100"
                }
                open={() => open("Activity", x.id)}
              />
            )),
        ]);
      case "Quiz":
        return (
          q && (
            <QuizAttempt room={r} quiz={q} step={step} move={move} now={now} />
          )
        );
      case "Activity":
        return (
          t && (
            <>
              <View style={{ gap: 6 }}>
                <Text style={s.note}>
                  {[r.name, t.term].filter(Boolean).join(" · ")}
                </Text>
                <Text
                  style={[
                    s.label,
                    {
                      color: w
                        ? c.positive
                        : t.due && now > t.due
                          ? c.danger
                          : c.ink,
                    },
                  ]}
                >
                  {w
                    ? w.grade !== undefined
                      ? "Graded · " + w.grade + " / 100"
                      : t.due && w.submitted && w.submitted > t.due
                        ? "Submitted late"
                        : "Submitted · Awaiting review"
                    : t.due && now > t.due
                      ? "Overdue"
                      : accessible
                        ? "Not submitted"
                        : statusOf(t, now)}
                </Text>
                <Text style={s.body}>
                  {t.due ? "Due " + displayTime(t.due) : "No deadline"}
                </Text>
                {note(windowLabel(t, now))}
              </View>
              {accessible && (
                <>
                  {heading("Instructions")}
                  {!!t.instructions && (
                    <Text selectable style={s.body}>
                      {t.instructions}
                    </Text>
                  )}
                  {note(
                    "A written answer is required. You can attach a PDF, JPEG or PNG up to 8 MB.",
                  )}
                  {!!t.criteria && (
                    <>
                      {heading("Grading criteria")}
                      <Text selectable style={s.body}>
                        {t.criteria}
                      </Text>
                    </>
                  )}
                  {t.file && <MaterialLink room={r.id} item={t} run={run} />}
                </>
              )}
              {(accessible || w) &&
                heading(
                  editing && accessible ? "Edit submission" : "Your submission",
                )}
              {w && (!editing || !accessible || w.grade !== undefined) ? (
                <>
                  <Text style={s.body}>{w.text}</Text>
                  {w.feedback && (
                    <>
                      {heading("Feedback")}
                      {note(w.feedback)}
                    </>
                  )}
                  {w.submitted && note(displayTime(w.submitted))}
                  {accessible && w.file && (
                    <MaterialLink
                      room={r.id}
                      item={t}
                      student={w.student}
                      filename={w.fileName}
                      run={run}
                    />
                  )}
                  {accessible &&
                    w.grade === undefined &&
                    button("Edit submission", () => {
                      set({ [item]: w.text });
                      editWork(true);
                    })}
                </>
              ) : (
                accessible && (
                  <>
                    <View style={{ gap: 8 }}>
                      <Input
                        label="Your answer"
                        value={fields[item]}
                        multi
                        maxLength={5000}
                        set={(v) => set((old) => ({ ...old, [item]: v }))}
                      />
                      {note(
                        (fields[item]?.length || 0) + " / 5,000 characters",
                      )}
                    </View>
                    <MaterialPicker
                      error={fileIssue}
                      warn={warnFile}
                      existing={w?.fileName || (w?.file ? "PDF" : undefined)}
                      value={attachment}
                      change={attach}
                      progress={progress}
                      disabled={busy}
                    />
                    {button(
                      w ? "Update submission" : "Turn in",
                      () =>
                        run(
                          () =>
                            api.call(
                              "rooms/" +
                                r.id +
                                "/" +
                                (w ? "updateWork" : "turnIn"),
                              withFile(
                                { id: item, text: fields[item] },
                                attachment,
                                updateProgress,
                              ),
                            ),
                          () => {
                            set({});
                            editWork(false);
                            attach(undefined);
                            warnFile("");
                          },
                        ),
                      true,
                      !!fileIssue || !fields[item]?.trim() || busy,
                    )}
                    {w &&
                      button(
                        "Cancel",
                        () => {
                          set({});
                          editWork(false);
                          attach(undefined);
                          warnFile("");
                        },
                        false,
                        busy,
                      )}
                  </>
                )
              )}
            </>
          )
        );
      case "Reward Details": {
        const reward = r.rewards.find((x) => x.id === item);
        return (
          reward && (
            <>
              {note(r.name)}
              <View style={[s.group, { padding: 20, gap: 12 }]}>
                <View
                  style={{
                    alignItems: "center",
                    padding: 24,
                    borderRadius: 16,
                    backgroundColor: c.surface,
                  }}
                >
                  <Art name="gift" size={130} />
                </View>
                {note(
                  reward.cost +
                    (reward.cost === 1 ? " point · " : " points · ") +
                    balance.available +
                    " available",
                )}
                {note(
                  "Points are held until your instructor approves or rejects the request.",
                )}
              </View>
              {button(
                "Request reward",
                () =>
                  notify("Reserve " + reward.cost + " points?", reward.title, [
                    { text: "Cancel" },
                    {
                      text: "Request",
                      onPress: () =>
                        act("request", item, {}, () => {
                          switchMarket("History");
                          back();
                        }),
                    },
                  ]),
                true,
                reward.cost > balance.available,
              )}
            </>
          )
        );
      }
      case "Class rewards":
      case "Rewards":
        return (
          <>
            {page === "Rewards" &&
              choose &&
              group(
                active.map((x) => (
                  <Row
                    key={x.id}
                    title={x.name}
                    icon={BookOpen}
                    selected={r === x}
                    open={() => {
                      select(x.id);
                      choosing(false);
                    }}
                  />
                )),
              )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                "View points history, " +
                balance.available +
                " points available"
              }
              style={[s.row, s.group, { padding: 16, gap: 16 }]}
              onPress={() => switchMarket("History")}
            >
              <Layers color={c.primary} size={25} />
              <View>
                {note("My Merit Points")}
                <Text style={s.title}>{balance.available}</Text>
              </View>
            </Pressable>
            {note(
              balance.reserved +
                " reserved · " +
                balance.earned +
                " earned · " +
                balance.spent +
                " redeemed",
            )}

            {market === "Available"
              ? group(
                  r.rewards.map((x) => (
                    <RewardLine
                      key={x.id}
                      title={x.title}
                      cost={x.cost}
                      eligible={balance.available >= x.cost}
                      open={() => open("Reward Details", x.id)}
                    />
                  )),
                  [
                    Ticket,
                    "No rewards available",
                    "Your instructor can add rewards for this classroom.",
                  ],
                )
              : market === "History" && !r.claims.length && r.ledger.length > 0
                ? null
                : group(
                    r.claims
                      .filter(
                        (x) => market === "History" || x.status === "approved",
                      )
                      .sort(
                        (a, b) => Number(b.id === item) - Number(a.id === item),
                      )
                      .map((x) => (
                        <View
                          key={x.id}
                          style={{
                            padding: 16,
                            gap: 8,
                            backgroundColor:
                              x.id === item ? c.selected : undefined,
                          }}
                        >
                          <Text style={s.label}>
                            {x.title} · {x.status}
                          </Text>
                          {note(x.cost + " merits")}
                          {x.voucher && (
                            <Text selectable style={s.body}>
                              {x.voucher}
                            </Text>
                          )}
                          {x.expires > 0 &&
                            note("Expires " + displayTime(x.expires))}
                          {x.record && note(x.record)}
                          {x.status === "pending" &&
                            button(
                              "Cancel request",
                              () => act("cancel", x.id),
                              false,
                            )}
                        </View>
                      )),
                    market === "History"
                      ? [
                          Coins,
                          "No reward history",
                          "Earn merit points by completing assessments.",
                        ]
                      : [
                          Ticket,
                          "No active vouchers",
                          "Approved reward requests will appear here.",
                        ],
                  )}
            {market === "History" && r.ledger.length > 0 && (
              <>
                {heading("Merit transactions")}
                {group(
                  r.ledger
                    .slice()
                    .reverse()
                    .map((e, i) => (
                      <Row
                        key={i}
                        icon={Coins}
                        title={
                          (e.amount > 0 ? "+" : "") +
                          e.amount +
                          (Math.abs(e.amount) === 1 ? " point" : " points") +
                          (e.reserved ? " · " + e.reserved + " reserved" : "")
                        }
                        detail={displayTime(e.time)}
                      />
                    )),
                )}
              </>
            )}
          </>
        );
    }
  }
  const lesson =
    page === "Lesson" ? r?.lessons.find((l) => l.id === item) : undefined;
  if (user && r && accessible && lesson)
    return (
      <LessonDocument
        key={lesson.id}
        lesson={lesson}
        room={r}
        complete={() => act("complete", lesson.id)}
        busy={busy}
        message={message}
      />
    );
  const title =
    page === "Classroom"
      ? r?.name
      : page === "Lesson"
        ? "Lesson"
        : page === "Quiz"
          ? r?.quizzes.find((q) => q.id === item)?.title
          : page === "Activity"
            ? r?.tasks.find((t) => t.id === item)?.title
            : page === "Reward Details"
              ? r?.rewards.find((x) => x.id === item)?.title
              : page === "Class rewards"
                ? "Rewards"
                : page;
  if (!user)
    return (
      <SafeAreaView
        edges={["left", "right"]}
        style={[s.fill, { backgroundColor: c.surface }]}
      >
        {loading ? <Skeleton /> : <Credentials />}
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.canvas }]}>
      <KeyboardAvoidingView
        style={s.fill}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <SearchSurface>
          <StickyHeader>
            {page === "Home" ? (
              <DashboardHeader
                user={user}
                alerts={() => open("Alerts")}
                pending={hasAlerts}
                profile={() => navigate("Profile")}
              />
            ) : (
              <PageHeader
                title={title || page}
                back={detail ? back : undefined}
              >
                {page === "Classes" && (
                  <HeaderButton
                    label="Join a class"
                    icon={Plus}
                    action={() => open("Join a Class")}
                  />
                )}
                {["Rewards", "Class rewards"].includes(page) && (
                  <HeaderButton
                    label="Reward history"
                    icon={History}
                    action={() => switchMarket("History")}
                  />
                )}
              </PageHeader>
            )}
            {(page === "Home" || page === "Classes") && searchBox}
            {page === "Home" && r && (
              <Categories
                go={(label) =>
                  label === "Lessons"
                    ? open("All Lessons")
                    : label === "Grades"
                      ? open("My Grades")
                      : ["Classes", "Rewards"].includes(label)
                        ? navigate(label)
                        : open(label)
                }
              />
            )}
            {page === "Classes" && (
              <>
                {rooms.some((x) => !x.members[0].active) && (
                  <ClassFilters value={membership} set={setMembership} />
                )}
              </>
            )}
            {page === "Tasks" && (
              <Segments
                items={[
                  "All",
                  "Upcoming",
                  "In progress",
                  "Overdue",
                  "Completed",
                ]}
                value={status}
                onChange={filter}
              />
            )}
            {page === "Lessons" && (
              <Segments
                items={["All", "Ongoing", "Completed"]}
                value={lessonFilter}
                onChange={setLessons}
              />
            )}
            {r && (page === "Rewards" || page === "Class rewards") && (
              <>
                {page === "Class rewards" ? (
                  note(r.name)
                ) : (
                  <Pressable
                    onPress={() => choosing(!choose)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: choose }}
                    style={({ pressed }) => [
                      s.input,
                      s.row,
                      { borderColor: c.border, opacity: pressed ? 0.76 : 1 },
                      choose && s.focusedInput,
                    ]}
                  >
                    <BookOpen color={c.muted} />
                    <Text numberOfLines={1} style={[s.label, s.fill]}>
                      {r.name}
                    </Text>
                    <ChevronDown color={c.muted} />
                  </Pressable>
                )}
                <Segments
                  items={["Available", "Vouchers", "History"]}
                  value={market}
                  onChange={switchMarket}
                />
              </>
            )}
          </StickyHeader>
          <ScrollView
            ref={scroll}
            contentInsetAdjustmentBehavior="never"
            key={[page, roomId, item, step].join("/")}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
            contentContainerStyle={[
              s.page,
              {
                flexGrow: 1,
                paddingTop: 12,
                paddingBottom: detail ? 32 : tabInset + 20,
              },
            ]}
          >
            {!!message && (
              <StatePanel error={message} retry={() => run(async () => {})} />
            )}
            {loading ? <Skeleton /> : content()}
          </ScrollView>
        </SearchSurface>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
