import { QuickPress } from "./QuickActions";
import { tint } from "./Illustrations";
import { useDockInset } from "./GlassDock";
import { studentTasks } from "../../../packages/shared/student";
import { Shortcuts } from "./Shortcuts";
import { SearchBar, SearchSurface } from "./Search";
import {
  workspaceSearch,
  type Destination,
} from "../../../packages/shared/search";
import { PrivacyLink } from "./AccountPrivacy";
import { useDialog } from "./Sheet";
import { QuizAttempt } from "./QuizAttempt";
import { DetailAction, DetailCover } from "./Details";
import { Thumbnail, SectionHeading, Resume, LessonRail } from "../Discovery";
import { ClassFilters, Listings, classroom } from "../Discovery";
import { Text } from "../Type";
import { MaterialLink, MaterialPicker } from "./MaterialPicker";
import {
  displayTime,
  statusOf,
  windowLabel,
} from "../../../packages/shared/access";
import { type Change, withFile } from "../../../packages/shared/uploads";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useNavigationGuard, useOpenTab, usePageScroll } from "../navigation";
import {
  Art,
  Skeleton,
  GradeLine,
  RewardLine,
  Wordmark,
  Row,
  Segments,
  s,
  palette as c,
  StatePanel,
} from "../ui";
import {
  Avatar,
  StickyHeader,
  DashboardHeader,
  HeaderButton,
  PageHeader,
} from "./Headers";
import { ClassroomOverview } from "./Classroom";
import { JoinClass } from "./JoinClass";
import { Input, Button, usePullToRefresh } from "./controls";
import { LessonDocument } from "./LessonDocument";
import {
  Plus,
  ChevronDown,
  History,
  ChartNoAxesColumn,
  ChevronRight,
  BookOpen,
  ListChecks,
  UserRound,
  Bell,
  Circle,
  CircleCheck,
  ClipboardList,
  GraduationCap,
  FileText,
  Coins,
  Ticket,
} from "lucide-react-native";
import Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import { View, ScrollView, Pressable, BackHandler } from "react-native";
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
  const dock = useDockInset();
  const notify = useDialog();
  const {
    user,
    photo,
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
  const {
    item = "",
    roomId,
    view,
  } = useLocalSearchParams<{
    view?: string;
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
      params: {
        item: id,
        roomId: room?.id,
        ...(screen === "Quiz" && {
          type: room?.quizzes.find((q) => q.id === id)?.type,
        }),
      },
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
  const scroll = usePageScroll(detail ? undefined : paths[page], focused, view);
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
  useNavigationGuard(unsavedAnswer ? confirmLeave : undefined);
  function back() {
    confirmLeave(leave);
  }
  function confirmLeave(proceed: () => void) {
    if (!unsavedAnswer) return proceed();
    if (busy) return;
    notify("Discard your answer?", "Your work has not been submitted.", [
      { text: "Keep writing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          set({});
          attach(undefined);
          warnFile("");
          editWork(false);
          proceed();
        },
      },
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
      <View>{children}</View>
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
  const questions = (n: number) => n + (n === 1 ? " question" : " questions");
  const taskView =
    page === "Tasks" && ["Quizzes", "Exams", "Activities"].includes(view || "")
      ? view
      : undefined;
  const { jobs, upcoming, today, groupFor } = studentTasks(
    active,
    now,
    taskView,
  );
  const jobRows = (list: typeof jobs) =>
    group(
      list.map((x) => (
        <QuickPress
          accessibilityRole="button"
          key={x.id}
          style={[
            s.row,
            {
              paddingVertical: 16,
              borderBottomWidth: 0.5,
              borderColor: c.line,
            },
          ]}
          onPress={() => open(x.kind, x.id, x.room)}
        >
          {x.state === "Completed" ? (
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
                      ? c.accent
                      : c.muted,
              }}
              numberOfLines={1}
            >
              {today(x.due) ? "Today" : displayTime(x.due).split(",")[0]}
            </Text>
          )}
          <ChevronRight size={16} color={c.tertiary} />
        </QuickPress>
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
        ),
      )}
    />
  );
  const lessons = active.flatMap((room) =>
    room.lessons.map((l) => ({ room, l })),
  );
  const lessonRows = (list: typeof lessons) =>
    group(
      list.map(({ room, l }) => (
        <Row
          key={room.id + "/" + l.id}
          leading={<Thumbnail kind="lesson" name={l.title} />}
          eyebrow={
            !l.done.length && room.lessons.find((y) => !y.done.length) === l
              ? "Up next"
              : undefined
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
        rooms,
        false,
        page === "Classes" ? "Classes" : "Dashboard",
      ),
    [rooms, page],
  );
  const workspace = React.useMemo(
    () => (page === "Classes" ? workspaceSearch(rooms, false) : undefined),
    [page, rooms],
  );
  const searchBox = (
    <SearchBar
      workspace={workspace}
      source={source}
      placeholder={page === "Classes" ? "Search classes" : "Search AcadQuest"}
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
        const work =
          jobs.find((x) => x.state === "In progress") ??
          upcoming.find((x) => x.access === "Available");
        return (
          <Shortcuts
            feed={
              <>
                {next.length > 0 && (
                  <Resume
                    title={next[0].l.title}
                    detail={next[0].room.name}
                    name={next[0].l.title}
                    progress={Math.round(
                      (next[0].room.lessons.filter((x) => x.done.length)
                        .length *
                        100) /
                        next[0].room.lessons.length,
                    )}
                    open={() => open("Lesson", next[0].l.id, next[0].room)}
                  />
                )}
                {!!rooms.length && (
                  <View style={{ gap: 6 }}>
                    <SectionHeading
                      title="Your classes"
                      open={() => navigate("Classes")}
                    />
                    {classes(rooms.slice(0, 8))}
                  </View>
                )}
                <LessonRail
                  rooms={active}
                  visit={(room, id) => open("Lesson", id, room)}
                  all={() => open("All Lessons")}
                />
                {!!upcoming.length && (
                  <View>
                    <SectionHeading
                      title="Coming up"
                      open={() => {
                        filter("Upcoming");
                        openTab("/tasks?view=");
                      }}
                    />
                    {jobRows(upcoming.slice(0, 3))}
                  </View>
                )}
              </>
            }
            links={
              r
                ? [
                    "Classes",
                    "Lessons",
                    "All tasks",
                    "Activities",
                    "Grades",
                    "Rewards",
                  ]
                : ["Classes", "Profile"]
            }
            visit={(name) => {
              if (name === "Lessons") return open("All Lessons");
              if (name === "Grades") return open("My Grades");
              if (name === "All tasks" || name === "Activities") {
                filter("All");
                return openTab(
                  name === "Activities"
                    ? "/tasks?view=Activities"
                    : "/tasks?view=",
                );
              }
              if (name === "Rewards") switchMarket("Available");
              navigate(name);
            }}
            context={
              !r && (
                <View style={{ alignItems: "center", gap: 12 }}>
                  <Art name={rooms.length ? "calendar" : "school"} size={96} />
                  {note(
                    rooms.length
                      ? "Waiting for your instructor to approve your request."
                      : "Use your instructor’s invitation code to join a class.",
                  )}
                </View>
              )
            }
          >
            {work && (
              <Button
                primary
                icon={ListChecks}
                label={
                  (work.state === "In progress" ? "Resume " : "Open ") +
                  work.title
                }
                onPress={() => open(work.kind, work.id, work.room)}
              />
            )}
            <Button
              primary={!work && !next.length}
              icon={Plus}
              label="Join a Class"
              onPress={() => open("Join a Class")}
            />
            {r && (
              <Button
                icon={History}
                label="Reward History"
                onPress={() => {
                  switchMarket("History");
                  navigate("Rewards");
                }}
              />
            )}
          </Shortcuts>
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
                <Art name="school" size={76} />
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

      case "About":
        return (
          <View style={{ alignItems: "center", gap: 16, paddingVertical: 36 }}>
            <Wordmark size={24} />
            {note("Student application · " + Constants.expoConfig?.version)}
            <View
              style={{
                width: "100%",
                borderTopWidth: 1,
                borderColor: c.line,
                paddingTop: 24,
              }}
            >
              <Text style={[s.body, { textAlign: "center" }]}>
                Find class materials, turn in assignments and follow your
                progress across classes.
              </Text>
            </View>
            <PrivacyLink />
          </View>
        );
      case "Profile":
        return <ProfileSettings />;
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
                    ? "No " + (taskView?.toLowerCase() || "tasks") + " assigned"
                    : "No " + status.toLowerCase() + " tasks"}
                </Text>
                <Text style={s.note}>
                  {status === "All"
                    ? "New assignments will appear here."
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
                  groupFor(x) === key,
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
                      art="gift"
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
            {!r.leaderboard?.length &&
              note("No points have been recorded yet.")}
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
                <Avatar
                  name={entry.self ? user : entry.name}
                  photo={entry.self ? photo : undefined}
                  size={38}
                />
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
                    art="quiz"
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
                          questions(test.questionCount ?? test.questions.length)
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
              <DetailCover title={l.title} subtitle={r.name} />
              {note(windowLabel(l, now))}
              {!!l.done.length && note("Completed")}
            </>
          )
        );
      case "Grades":
        return (
          <>
            <View style={[s.row, { gap: 16 }]}>
              <Thumbnail name={r.name} />
              <View style={s.fill}>
                {heading(r.name)}
                {!!r.instructor && note(r.instructor)}
              </View>
            </View>
            {group([
              ...r.attempts
                .filter((x) => x.score !== undefined)
                .map((x) => (
                  <Row
                    key={x.quiz}
                    art="cap"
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
                    art="notebook"
                    title={x.title}
                    detail={
                      x.work[0].grade === undefined
                        ? "Awaiting review"
                        : x.work[0].grade + " / 100"
                    }
                    open={() => open("Activity", x.id)}
                  />
                )),
            ])}
          </>
        );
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
              <DetailCover title={t.title} kind="activity" />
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
              <DetailCover
                title={reward.title}
                subtitle={r.name}
                kind="reward"
              />
              <View style={{ gap: 12 }}>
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
                    art="school"
                    selected={r === x}
                    open={() => {
                      select(x.id);
                      choosing(false);
                    }}
                  />
                )),
              )}
            <QuickPress
              accessibilityRole="button"
              accessibilityLabel={
                "View points history, " +
                balance.available +
                " points available"
              }
              style={[
                s.row,
                {
                  padding: 20,
                  gap: 16,
                  backgroundColor: tint("cream"),
                  borderRadius: 20,
                },
              ]}
              onPress={() => switchMarket("History")}
            >
              <Art name="merit" size={60} />
              <View>
                {note("My Merit Points")}
                <Text style={s.title}>{balance.available}</Text>
              </View>
            </QuickPress>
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
                        art="coin"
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
  const [raised, raise] = useState(false);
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

  const quiz =
    page === "Quiz" ? r?.quizzes.find((x) => x.id === item) : undefined;
  const attempt = quiz && r?.attempts.find((x) => x.quiz === item);
  const hero =
    !!r &&
    !!title &&
    !message &&
    !loading &&
    (page === "Classroom" ||
      (page === "Activity" && !!current) ||
      page === "Reward Details" ||
      !!lesson ||
      (!!quiz && !attempt));
  function footer() {
    if (!r || loading) return null;
    if (page === "Classroom") {
      const target = next.find((x) => x.room === r);
      return (
        <DetailAction
          summary={
            r.lessons.filter((x) => x.done.length).length +
            " of " +
            r.lessons.length +
            " complete"
          }
          detail="Lesson progress"
          label={target ? "Continue" : "View lessons"}
          onPress={() =>
            target ? open("Lesson", target.l.id) : open("Lessons")
          }
        />
      );
    }
    const reward =
      page === "Reward Details" && r.rewards.find((x) => x.id === item);
    if (reward)
      return (
        <DetailAction
          summary={reward.cost + " points"}
          detail={balance.available + " available"}
          label="Request reward"
          disabled={busy || reward.cost > balance.available}
          onPress={() =>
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
            ])
          }
        />
      );
    if (quiz && !attempt)
      return (
        <DetailAction
          summary={quiz.seconds + " seconds"}
          detail={questions(quiz.questionCount ?? quiz.questions.length)}
          label={
            quiz.end <= now
              ? "Closed"
              : quiz.start && quiz.start > now
                ? "Scheduled"
                : "Start " + (quiz.type === "Exam" ? "exam" : "quiz")
          }
          disabled={
            busy || quiz.end <= now || !!(quiz.start && quiz.start > now)
          }
          onPress={() => act("start", item)}
        />
      );
    const task = page === "Activity" && r.tasks.find((x) => x.id === item);
    if (task && accessible) {
      const w = task.work[0];
      if (!w || (editing && w.grade === undefined))
        return (
          <DetailAction
            summary={task.due ? "Due" : "No deadline"}
            detail={task.due ? displayTime(task.due) : r.name}
            label={w ? "Update submission" : "Turn in"}
            disabled={busy || !!fileIssue || !fields[item]?.trim()}
            onPress={() =>
              run(
                () =>
                  api.call(
                    "rooms/" + r.id + "/" + (w ? "updateWork" : "turnIn"),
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
              )
            }
          />
        );
    }
    return null;
  }
  return (
    <SafeAreaView
      edges={hero ? ["left", "right"] : ["top", "left", "right"]}
      style={[s.fill, { backgroundColor: c.canvas }]}
    >
      <SearchSurface>
        <StickyHeader overlay={hero} raised={raised}>
          {page === "Profile" ? null : !detail ? (
            <DashboardHeader
              user={user}
              alerts={() => open("Alerts")}
              pending={hasAlerts}
              profile={() => navigate("Profile")}
            />
          ) : (
            <PageHeader
              category={
                detail
                  ? page === "My Grades"
                    ? "Grades"
                    : page === "All Lessons"
                      ? "Lessons"
                      : page === "Quiz"
                        ? "Quizzes"
                        : page === "Activity"
                          ? "Activities"
                          : page
                  : undefined
              }
              title={hero && !raised ? "" : taskView || title || page}
              back={detail ? back : undefined}
            >
              {page === "Class rewards" && (
                <HeaderButton
                  label="Reward history"
                  icon={History}
                  action={() => switchMarket("History")}
                />
              )}
            </PageHeader>
          )}
          {(!detail || page === "All Lessons" || page === "My Grades") &&
            searchBox}
        </StickyHeader>
        <ScrollView
          ref={scroll}
          onScroll={
            hero ? (e) => raise(e.nativeEvent.contentOffset.y > 24) : undefined
          }
          scrollEventThrottle={32}
          contentInsetAdjustmentBehavior="never"
          key={[page, roomId, item, step].join("/")}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          contentContainerStyle={[
            s.page,
            {
              flexGrow: 1,
              ...(page === "Profile" ? { paddingHorizontal: 24 } : {}),
              paddingTop: hero ? 0 : 16,
              paddingBottom: dock + 32,
            },
          ]}
        >
          {!detail && page !== "Home" && page !== "Profile" && (
            <View style={s.row}>
              <Text accessibilityRole="header" style={[s.title, s.fill]}>
                {taskView || title || page}
              </Text>
              {page === "Classes" && (
                <HeaderButton
                  label="Join a class"
                  icon={Plus}
                  action={() => open("Join a Class")}
                />
              )}
              {page === "Rewards" && (
                <HeaderButton
                  label="Reward history"
                  icon={History}
                  action={() => switchMarket("History")}
                />
              )}
            </View>
          )}
          {page === "Classes" && rooms.some((x) => !x.members[0].active) && (
            <ClassFilters value={membership} set={setMembership} />
          )}
          {page === "Tasks" && (
            <Segments
              items={["All", "Upcoming", "In progress", "Overdue", "Completed"]}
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
                    {
                      borderColor: c.border,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    },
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
          {!!message && (
            <StatePanel error={message} retry={() => run(async () => {})} />
          )}
          {loading ? <Skeleton label="Loading your classes…" /> : content()}
        </ScrollView>
        {footer()}
      </SearchSurface>
    </SafeAreaView>
  );
}
