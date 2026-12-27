import { Avatar } from "../components/Avatar";
import {
  useEffect,
  useMemo,
  useState,
  useCallback,
  type ComponentProps,
  type RefObject,
} from "react";
import { Bell, PanelLeft, RefreshCw } from "lucide-react";
import { useRooms } from "./useRooms";
import {
  assessmentLabel,
  assessmentType,
} from "../../../../packages/shared/navigation";
import { workspaceSearch } from "../../../../packages/shared/search";
import type { Destination } from "../../../../packages/shared/search";
import { api } from "../services/api";
import { applyAppearance, currentAppearance } from "../theme";
import { Brand, Navigation } from "../layouts/Navigation";
import { Footer } from "../layouts/Footer";
import { SearchField } from "../components/SearchField";
import { confirmAction } from "../components/Controls";
import { InfoPage } from "../pages/info/InfoPage";
import { SettingsPage } from "../pages/settings/SettingsPage";
import { SearchResultsPage } from "../pages/SearchResultsPage";
import { href, infoPages, type Page } from "../routes/routes";
import {
  Classes,
  Classroom,
  Home,
  Tasks,
  Lessons,
  Grades,
  alertsUrl,
  destination,
  joinUrl,
  overview,
} from "./learning";
import { Join } from "./Join";
import { Activity, Attempt, Lesson } from "./Work";
import { Rewards } from "./Rewards";
import "./student.css";

const params = new URLSearchParams(location.search);
const view = params.get("view") || "";
const item = params.get("item") || "";
const kind = assessmentType(params.get("type"));

export default function StudentPortal({
  page,
  resource,
  initialRooms,
  collapsed,
  collapse,
  savingNav,
  dirty,
  onLogout,
}: {
  page: Page;
  resource?: string;
  initialRooms: import("../../../../packages/shared").Room[];
  collapsed: boolean;
  collapse: (value: boolean) => void;
  savingNav: boolean;
  dirty: RefObject<boolean>;
  onLogout: () => void;
}) {
  const [profile, setProfile] = useState(() => api.profile()!);
  const info = infoPages.includes(page);
  const { rooms, now, error, notice, run, busy } = useRooms(
    !info,
    initialRooms,
  );
  const fetchSearchPage = useCallback(
    (query: string, page: number, signal: AbortSignal) =>
      api.call(
        "search?q=" + encodeURIComponent(query) + "&page=" + page,
        undefined,
        true,
        signal,
      ),
    [],
  );
  const actions = { run, busy };
  const [appearance, change] = useState(currentAppearance);
  const source = useMemo(
    () =>
      workspaceSearch(
        rooms || [],
        false,
        page === "Classes" ? "Classes" : "Dashboard",
      ),
    [rooms, page],
  );

  const active = useMemo(
    () =>
      rooms
        ?.filter((x) => x.members[0]?.active)
        .map((room) => ({
          ...room,
          lessons: room.lessons || [],
          quizzes: room.quizzes || [],
          tasks: room.tasks || [],
          attempts: room.attempts || [],
          claims: room.claims || [],
        })) || [],
    [rooms],
  );
  const selected = page === "Classroom" ? resource : params.get("class");
  const room = selected
    ? active.find((x) => x.id === selected)
    : page === "Rewards"
      ? active[0]
      : page === "Lesson viewer"
        ? active.find((x) => x.lessons.some((l) => l.id === resource))
        : undefined;
  const list = room ? [room] : active;
  const summary = useMemo(() => overview(active, now), [active, now]);
  const alerts = page === "Student dashboard" && view === "alerts",
    joining = page === "Classes" && view === "join";
  const lesson = room?.lessons.find((l) => l.id === resource);
  const quiz = room?.quizzes.find((q) => q.id === item);
  const task = room?.tasks.find((t) => t.id === item);
  const category =
    page === "Activities"
      ? "Activities"
      : kind
        ? assessmentLabel(kind)
        : view === "tests"
          ? "Assessments"
          : undefined;
  const parent =
    page === "Student dashboard"
      ? "Dashboard"
      : page === "Classroom"
        ? "Classes"
        : page === "Lesson viewer"
          ? "Lessons"
          : page === "Assessments"
            ? kind
              ? assessmentLabel(kind)
              : "All tasks"
            : page;
  const titles: Partial<Record<Page, string>> = {
    "Student dashboard": alerts
      ? "Alerts"
      : "Welcome, " + profile.name.split(" ")[0],
    Classes: joining ? "Join a class" : "Classes",
    Classroom: room?.name,
    "Lesson viewer": lesson?.title,
    Assessments: quiz?.title || category || "All tasks",
    Activities: task?.title,
    Settings: "Profile",
    Grades: "My grades",
  };
  const title = titles[page] || page;
  useEffect(() => {
    document.title = title + " · AcadQuest";
  }, [title]);
  const avatar = <Avatar name={profile.name} photo={profile.photo} />;
  const unavailable = (
    <p role="alert">
      This item is no longer available. <a href="/classes">View classes</a>
    </p>
  );
  const scoped = [
    "Lessons",
    "Assessments",
    "Activities",
    "Grades",
    "Rewards",
  ].includes(page);
  const detail = page === "Lesson viewer" || (!!item && scoped);
  const section = page === "Lesson viewer" ? "Lessons" : page;
  const account = (
    <div className="settingsAccount">
      <div className="inline">
        {avatar}
        <div>
          <b>{profile.name}</b>
          <small>Student</small>
        </div>
      </div>
      <button
        disabled={busy}
        onClick={async () => {
          if (await confirmAction("Sign out?", "Sign out"))
            await run(async () => {
              await api.logout();
              dirty.current = false;
              onLogout();
              location.replace("/login");
            });
        }}
      >
        Sign out
      </button>
    </div>
  );

  function content() {
    if (info)
      return (
        <InfoPage page={page as ComponentProps<typeof InfoPage>["page"]} />
      );
    if (page === "Search")
      return (
        <SearchResultsPage<Destination>
          fetchPage={fetchSearchPage}
          select={({ section, room, id }) =>
            location.assign(destination(section, room, id))
          }
        />
      );
    if (page === "Settings")
      return (
        <SettingsPage
          student
          onSaved={(name) => setProfile((p) => ({ ...p, name }))}
          account={account}
          profile={{ ...profile, appearance }}
          run={run}
          busy={busy}
          dirty={dirty}
          collapsed={collapsed}
          collapse={collapse}
          savingNav={savingNav}
          setAppearance={(value) => {
            change(value);
            applyAppearance(value);
          }}
          setModal={() => location.assign(alertsUrl)}
          reviewCount={summary.count}
        />
      );
    if (!rooms)
      return error ? (
        <button onClick={() => location.reload()}>Try again</button>
      ) : (
        <section
          className="studyLoading"
          role="status"
          aria-label="Opening your classes"
        >
          <div className="studyLoadingCards" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <i key={item} />
            ))}
          </div>
          <div className="studyLoadingRows" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <i key={item} />
            ))}
          </div>
          <span>Opening your classes…</span>
        </section>
      );
    if (page === "Student dashboard")
      return <Home {...{ rooms, now, alerts, summary }} />;
    if (page === "Classes")
      return joining ? <Join {...actions} /> : <Classes rooms={rooms} />;
    if (selected && !room) return unavailable;
    if (!active.length)
      return (
        <section className="studyCard">
          <h2>
            {rooms.length
              ? "Waiting for instructor approval"
              : "Join your first class"}
          </h2>
          <a href={joinUrl}>Join a class</a>
        </section>
      );
    switch (page) {
      case "Classroom":
        return room ? (
          <Classroom room={room} leaderboard={view === "leaderboard"} />
        ) : (
          unavailable
        );
      case "Lessons":
        return <Lessons rooms={list} now={now} />;
      case "Lesson viewer":
        return room && lesson ? (
          <Lesson room={room} lesson={lesson} now={now} {...actions} />
        ) : (
          unavailable
        );
      case "Assessments":
      case "Activities":
        if (!item) return <Tasks rooms={list} now={now} category={category} />;
        if (page === "Assessments" && room && quiz)
          return <Attempt room={room} quiz={quiz} {...actions} />;
        if (page === "Activities" && room && task)
          return (
            <Activity
              room={room}
              task={task}
              now={now}
              dirty={dirty}
              {...actions}
            />
          );
        return unavailable;
      case "Grades":
        return <Grades rooms={list} />;
      case "Rewards":
        return room ? (
          <Rewards
            room={room}
            {...{ item, view }}
            claim={params.get("claim")}
            {...actions}
          />
        ) : (
          unavailable
        );
    }
  }
  return (
    <div className={"shell student " + (collapsed ? "compact" : "")}>
      <Navigation
        student
        brand={<Brand />}
        parent={parent}
        onAccount={() => location.assign("/settings")}
        avatar={avatar}
        user={profile.name}
      />
      <div className="workspace">
        {!info && (
          <header className="studyTools">
            <button
              type="button"
              disabled={savingNav}
              aria-expanded={!collapsed}
              aria-label="Toggle compact navigation"
              title="Toggle compact navigation"
              onClick={() => collapse(!collapsed)}
            >
              <PanelLeft />
            </button>
            <SearchField
              toolbar
              placeholder={
                page === "Classes" ? "Search classes" : "Search AcadQuest"
              }
              source={source}
              label={
                page === "Classes"
                  ? "Search classes"
                  : "Search classes, lessons or tasks"
              }
              select={({ section, room, id }) =>
                location.assign(destination(section, room, id))
              }
            />
            <a href={alertsUrl} aria-label={"Alerts, " + summary.count}>
              <Bell size={20} />
              {summary.count}
            </a>
            <button
              aria-label="Refresh"
              title="Refresh"
              disabled={busy}
              onClick={() => run(async () => {})}
            >
              <RefreshCw />
            </button>
          </header>
        )}
        <main>
          {!info && (
            <div className="spread studyTitle">
              <div>
                {room && page !== "Classroom" && (
                  <a href={href("Classroom", room.id)}>{room.name}</a>
                )}
                {detail && room && (
                  <a href={href(section, room.id)}>
                    {" "}
                    / {parent === "All tasks" ? "All tasks" : section}
                  </a>
                )}
                {page === "Classroom" && <a href="/classes">All classes</a>}
                <h1>{title}</h1>
              </div>
              {scoped && !detail && active.length > 0 && (
                <select
                  aria-label="Classroom"
                  value={room?.id || ""}
                  onChange={(e) => {
                    const url = new URL(location.href);
                    if (e.target.value)
                      url.searchParams.set("class", e.target.value);
                    else url.searchParams.delete("class");
                    url.searchParams.delete("claim");
                    location.assign(url);
                  }}
                >
                  {page !== "Rewards" && <option value="">All classes</option>}
                  {active.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {content()}
        </main>
        <Footer instructor />
      </div>
    </div>
  );
}
