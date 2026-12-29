import {Select} from "./components/Fields";
import { Avatar } from "./components/Avatar";
import { useVerification } from "../../../packages/shared/useVerification";
import { PendingVerification } from "./layouts/Verification";
import { Overview } from "./pages/dashboard/Overview";
import {
  assessmentType,
  assessmentLabel,
  matchesType,
} from "../../../packages/shared/navigation";
import type { Room } from "../../../packages/shared";
import { api } from "./services/api";
import React, { useState, useEffect } from "react";

import { scheduleValues } from "../../../packages/shared/access";
import {AppHeader} from "./layouts/AppHeader";
import {InboxProvider} from "./pages/Inbox";
import {Community, communityPage} from "./pages/Community";
import {Clay,Toast,ShareLink} from "./components/Discovery";
import {
  ActionForm,
  type RecordForm,
  type FormOptions,
} from "./components/ActionForm";
import {
  VisibilityContext,
  VisibilityControls,
  VisibilityStatus,
} from "./components/Visibility";

import { useQueryFilter } from "./hooks/useQueryFilter";
import { RewardsPage } from "./pages/rewards/RewardsPage";
import { GradesPage } from "./pages/grades/GradesPage";
import { ActivitiesPage } from "./pages/activities/ActivitiesPage";
import { AssessmentsPage } from "./pages/assessments/AssessmentsPage";
import { LessonsPage } from "./pages/lessons/LessonsPage";
import {InstructorsPage} from "./pages/Faculty";
import { StudentsPage } from "./pages/students/StudentsPage";

import { Brand } from "./layouts/Navigation";
import { Loading } from "./layouts/Loading";
import { reviewItems, attendanceTarget } from "../../../packages/shared/search";

import {
  href,
  param,
  resolvePage,
  roleDestination,
  recordHref,
  infoPages,
} from "./routes/routes";
import type { Draft } from "../../../packages/shared/teaching";

import { ClassTable, Classroom } from "./features/classrooms/Classroom";

import { PageHeader } from "./layouts/PageHeader";
import { Credentials } from "./layouts/AuthLayout";
import { SearchResultsPage } from "./pages/SearchResultsPage";

import { Dialog, confirmAction } from "./components/Controls";
import { Footer } from "./layouts/Footer";
import { InfoPage } from "./pages/info/InfoPage";
import { applyAppearance, currentAppearance } from "./theme";

import { Plus, ChevronRight, LogOut } from "lucide-react";
const create: Record<string, string> = {
  Classes: "New classroom",
  Lessons: "New lesson",
  Assessments: "Create assessment",
  Activities: "New activity",
  Rewards: "New reward",
};
const Banks = React.lazy(async () => ({ default: (await import("./pages/banks/Banks")).Banks }));
const EditorPage = React.lazy(async () => ({ default: (await import("./pages/EditorPage")).EditorPage }));
const AttendancePage = React.lazy(async () => ({ default: (await import("./pages/attendance/AttendancePage")).AttendancePage }));
const Results = React.lazy(async () => ({ default: (await import("./features/assessments/Results")).Results }));
const SettingsPage = React.lazy(async () => ({ default: (await import("./pages/settings/SettingsPage")).SettingsPage }));
const StudentPortal = React.lazy(() => import("./student/StudentPortal"));
const Analytics = React.lazy(async () => {
  const { Analytics } = await import("./pages/dashboard/Analytics");
  return { default: Analytics };
});
const LessonViewer = React.lazy(async () => {
  const { LessonViewer } = await import("./features/lessons/LessonViewer");
  return { default: LessonViewer };
});

const current = resolvePage(location.pathname);
const tab = current?.page || "Login",
  resource = current?.id,
  params = new URLSearchParams(location.search);

const publicPage =
  tab === "Landing" || tab === "Login" || infoPages.includes(tab);
const section: Record<string, string> = {
  Classroom: "Classes",
  "Lesson editor": "Lessons",
  "Lesson viewer": "Lessons",
  "New lesson": "Lessons",
  "Create assessment": "Assessments",
  "Assessment editor": "Assessments",
  "Assessment results": "Assessments",
  Submissions: "Activities",
  "Redemption requests": "Rewards",
};
const parent = section[tab] || tab;
const kind =
  parent === "Assessments" ? assessmentType(params.get("type")) : undefined;
const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("aq-account")
    : null;
const signIn = () =>
  location.replace(
    "/login?return=" + encodeURIComponent(location.pathname + location.search),
  );
export function Portal() {
  const [student, setStudent] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]),
    [profile, profileSet] = useState({
      admin: false,
      photo: undefined as string | undefined,
      id: "",
      email: "",
      name: "",
      compact: false,
      appearance: currentAppearance(),
      version: 0,
    }),
    [fatal, fail] = useState("");

  const dirty = React.useRef(false);
  const draft = drafts.find((x) => x.id === resource);

  useEffect(() => applyAppearance(profile.appearance), [profile.appearance]);

  const [user, setUser] = useState(""),
    [rooms, setRooms] = useState<Room[]>([]),
    [msg, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [modal, setModal] = useState(""),
    [status, segment] = useQueryFilter("filter", "All"),
    [collapsed, collapse] = useState(false),
    [loading, load] = useState(true),
    [success, saved] = useState("");
  const reviews = React.useMemo(
    () => (student ? [] : reviewItems(rooms)),
    [rooms, modal, student],
  );
  const search = params.get("q") || "";
  const target = params.get("target") || undefined;
  useEffect(() => {
    if (!loading && (target || params.has("student")))
      document
        .querySelector<HTMLElement>('[data-target="true"]')
        ?.scrollIntoView({ block: "center" });
  }, [loading, target]);
  const [bankRefresh, reloadBanks] = useState(0);
  const restoredNav = React.useRef(false);
  const [savingNav, setSavingNav] = useState(false);
  const navKey = (account: string) => "aq.navigation." + account;
  async function syncNavigation(key: string, compact: boolean) {
    setSavingNav(true);
    try {
      await api.call("navigation", { compact });
      profileSet((p) => ({ ...p, compact }));
      try {
        if (localStorage.getItem(key) === String(compact))
          localStorage.removeItem(key);
      } catch {}
    } catch (e) {
      notify("Could not sync navigation. " + (e as Error).message);
    } finally {
      setSavingNav(false);
    }
  }
  function restoreNavigation(
    account: string,
    compactPreference: boolean,
    admin: boolean,
  ) {
    if (restoredNav.current) return;
    restoredNav.current = true;
    let compact = compactPreference;
    try {
      const key = navKey(account);
      const pending = localStorage.getItem(key);
      if (pending !== null) {
        compact = pending === "true";
        if (!admin) void syncNavigation(key, compact);
      }
    } catch {}
    collapse(compact);
  }
  function toggleNavigation(compact: boolean) {
    if (savingNav) return;
    collapse(compact);
    const key = navKey(profile.id || profile.email);
    try {
      localStorage.setItem(key, String(compact));
    } catch {}
    if (!profile.admin) void syncNavigation(key, compact);
  }
  function toggleStudentNavigation(compact: boolean) {
    collapse(compact);
    try {
      localStorage.setItem(navKey(profile.id), String(compact));
    } catch {}
  }
  const verification = useVerification(api);
  const [canSetup, allowSetup] = useState(false);
  const [remembered, remember] = useState("");
  const selected =
    tab === "Classroom"
      ? resource
      : params.get("class") || (resource ? "" : remembered);
  const r = selected
    ? rooms.find((x) => x.id === selected)
    : resource
      ? rooms.find(
          (x) =>
            x.id === draft?.room ||
            [...x.lessons, ...x.quizzes, ...x.tasks].some(
              (i) => i.id === resource,
            ),
        )
      : rooms[0];
  const name = (id: string) => r?.members.find((m) => m.id === id)?.name;
  function navigate(x: string, id = r?.id) {
    const retainType =
      kind && (x === "Assessments" || x === "Create assessment");
    location.assign(
      href(x, id) + (retainType ? (id ? "&" : "?") + "type=" + kind : ""),
    );
  }
  function createItem(x: string, roomId = r?.id) {
    const target = rooms.find((room) => room.id === roomId);
    if (x === "New classroom") {
      openForm(x, {
        label: "Create classroom",
        fields: ["name", "section", "year", "semester"],
        send: (d) => api.call("rooms", d),
        onSaved: (result) =>
          location.assign(
            href("Classroom", (result as Room).id) + "?created=1",
          ),
      });
    } else if (target) {
      if (x === "New activity" || x === "New reward") {
        const activity = x === "New activity";
        openForm(x, {
          label: activity ? "Assign activity" : "Offer reward",
          description: target.name,
          fields: activity
            ? [
                "title",
                "instructions",
                "criteria",
                "start",
                "end",
                "due",
                "term",
                "draft",
                "file",
              ]
            : ["title", "cost","file"],
          send: (d, wrap) =>
            api.call(
              "rooms/" + target.id + (activity ? "/activity" : "/reward"),
              activity
                ? wrap({
                    ...scheduleValues(d),
                    title: d.title,
                    instructions: d.instructions,
                    criteria: d.criteria,
                    term: d.term || undefined,
                    draft: d.draft === "yes",
                  })
                : wrap(d),
            ),
        });
      } else navigate(x, target.id);
    }
  }
  const [record, setRecord] = useState<FormOptions>();
  const refreshVersion = React.useRef(0);
  async function refresh() {
    const version = ++refreshVersion.current;
    const summary =
      tab === "Dashboard" || tab === "Analytics" || infoPages.includes(tab);
    const [data, workspace] = await Promise.all([
      summary ? (api.call("rooms?summary=1") as Promise<Room[]>) : api.rooms(),
      api.call(summary ? "workspace?summary=1" : "workspace"),
    ]);
    if (version !== refreshVersion.current) return;
    const account = workspace.profile.id || workspace.profile.email;
    const key = "aq.class." + account;
    let preferred = data[0]?.id;
    try {
      const previous = localStorage.getItem(key);
      if (selected && data.some((room) => room.id === selected))
        localStorage.setItem(key, selected);
      if (data.some((room) => room.id === previous)) preferred = previous!;
    } catch {
      // Browser storage may be disabled. The URL still carries the class.
    }
    if (!selected && !resource && preferred) remember(preferred);
    setRooms(data);
    profileSet(
      workspace.profile.admin
        ? { ...workspace.profile, appearance: currentAppearance() }
        : workspace.profile,
    );
    setUser(workspace.profile.name);
    setDrafts(workspace.drafts);
    restoreNavigation(
      account,
      workspace.profile.compact,
      workspace.profile.admin,
    );
    if (
      !selected &&
      !resource &&
      data.length &&
      !["Settings", "Classes","Search"].includes(tab)&&!communityPage(tab)
    )
      param("class", preferred);
  }
  const submitting = React.useRef(false);
  async function run(fn: () => Promise<unknown>, silent = false) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    notify("");
    saved("");
    try {
      await fn();
      setModal("");
      setRecord(undefined);
      if (!silent && tab !== "Attendance") saved("Saved");
      if (!publicPage) {
        try {
          await refresh();
        } catch (e) {
          if (silent || (e as Error).message === "Sign in again") throw e;
          notify("Refresh the page to see your saved changes.");
        }
      }
    } catch (e) {
      const message = (e as Error).message;
      if (message === "Sign in again") signIn();
      else notify(message);
    } finally {
      submitting.current = false;
      setBusy(false);
      load(false);
    }
  }
  useEffect(() => {
    const restore = async () => {
      try {
        if (!current) {
          fail("Page not found");
          return;
        }
        if (await api.restore()) {
          const path = location.pathname + location.search;
          const destination = roleDestination(
            api.isTeacher(),
            tab === "Login" ? params.get("return") : path,
          );
          if (destination !== path) {
            location.replace(destination);
            return;
          }
          if (api.isTeacher()) await refresh();
          else {
            const studentProfile = api.profile()!;
            const data = await api.rooms();
            let compact = false;
            try {
              compact =
                localStorage.getItem(navKey(studentProfile.id)) === "true";
            } catch {}
            setRooms(data);
            profileSet((current) => ({
              ...current,
              admin: false,
              id: studentProfile.id,
              name: studentProfile.name,photo:studentProfile.photo,
              compact,
              appearance: studentProfile.appearance,
            }));
            setUser(studentProfile.name);
            restoredNav.current = true;
            collapse(compact);
            setStudent(true);
            applyAppearance(studentProfile.appearance);
          }
        } else if (!publicPage) {
          signIn();
          return;
        } else allowSetup(api.canSetup());
        load(false);
      } catch {
        if (infoPages.includes(tab)) {
          load(false);
          return;
        }
        fail(
          "Could not load your workspace. Check the connection and try again.",
        );
      }
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const revisit = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    const changed = () => location.reload();
    if (!infoPages.includes(tab)) channel?.addEventListener("message", changed);
    window.addEventListener("beforeunload", leave);
    window.addEventListener("pageshow", revisit);
    void restore();
    return () => {
      channel?.removeEventListener("message", changed);
      window.removeEventListener("beforeunload", leave);
      window.removeEventListener("pageshow", revisit);
    };
  }, []);
  useEffect(() => {
    if (
      student ||
      ![
        "Lessons",
        "Assessments",
        "Activities",
        "Submissions",
        "Attendance",
      ].includes(tab) ||
      busy ||
      modal ||
      record ||
      loading
    )
      return;
    const sync = () => {
      if (!document.hidden && !dirty.current && !submitting.current)
        void refresh().catch(() =>
          notify("Unable to refresh records. Try again."),
        );
    };
    window.addEventListener("focus", sync);
    const timer = window.setInterval(sync, 20000);
    return () => {
      window.removeEventListener("focus", sync);
      window.clearInterval(timer);
    };
  }, [busy, modal, record, loading, tab, student]);
  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => saved(""), 2200);
    return () => clearTimeout(id);
  }, [success]);
  const action = (op: string, data: object) =>
    r
      ? api.call("rooms/" + r.id + "/" + op, data)
      : Promise.reject(Error("Select a class"));
  async function removeRecord(op: string, id: string, title: string) {
    const detail =
      op === "deleteQuiz"
        ? "This also removes its attempts and related merit awards."
        : op === "deleteActivity"
          ? "This also removes all student submissions and attached files."
          : "This permanently removes the lesson and its attached files.";
    if (!(await confirmAction("Delete " + title + "?", "Delete", detail, true)))
      return;
    await run(() => action(op, { id }));
  }
  async function removeClass(id: string) {
    const target = rooms.find((item) => item.id === id);
    if (
      !target ||
      !(await confirmAction(
        "Delete this classroom?",
        "Delete classroom",
        "This permanently removes " +
          target.name +
          ", its student roster, lessons, assessments, activities, attendance, and attached files.",
        true,
      ))
    )
      return;
    let removed = false;
    await run(async () => {
      await api.call("rooms/" + id + "/deleteClass", {});
      removed = true;
    });
    if (removed && tab === "Classroom") location.assign("/classes");
  }

  function openForm(title: string, options: FormOptions) {
    notify("");
    setRecord(options);
    setModal(title);
  }
  const editRecord: RecordForm = (
    title,
    fields,
    send,
    initial,
    label,
    description,
  ) => (
    <button
      disabled={busy}
      onClick={() =>
        openForm(title, {
          fields,
          send,
          initial,
          description,
          label: label ?? (initial ? "Save changes" : title),
        })
      }
    >
      {title}
    </button>
  );
  const btn = (label: string, op: string, id: string) => {
    const destructive = [
      "reject",
      "rejectStudent",
      "close",
      "retireReward",
    ].includes(op);
    const detail =
      op === "rejectStudent"
        ? "This student will not be enrolled in the classroom."
        : op === "reject"
          ? "This redemption request will be declined."
          : op === "retireReward"
            ? "This reward will be retired."
            : op === "close"
              ? "This will close the assessment or activity."
              : undefined;
    return (
      <button
        disabled={busy}
        className={destructive ? "destructive" : undefined}
        onClick={async () => {
          if (
            op === "approveStudent" ||
            (await confirmAction(label + "?", label, detail, destructive))
          )
            void run(() => action(op, { id }));
        }}
      >
        {label}
      </button>
    );
  };
  const brand = <Brand />;
  const error = msg && <p role="alert">{msg}</p>;
  if (fatal)
    return (
      <main className="failure">
        <h1>Something went wrong</h1>
        <p>{fatal}</p>
        <button onClick={() => location.reload()}>Try again</button>
        <a href="/">Home</a>
      </main>
    );
  if (loading) return <Loading label="Opening Cogni…" />;
  if (student)
    return (
      <React.Suspense fallback={<Loading label="Opening your classes…" />}>
        <StudentPortal
          page={tab}
          resource={resource}
          initialRooms={rooms}
          collapsed={collapsed}
          collapse={student ? toggleStudentNavigation : toggleNavigation}
          savingNav={savingNav}
          dirty={dirty}
          onLogout={() => channel?.postMessage("logout")}
        />
      </React.Suspense>
    );
  if (verification.email) return <PendingVerification state={verification} />;
  if (!user && !infoPages.includes(tab))
    return (
      <Credentials
        landing={tab === "Landing"}
        brand={brand}
        error={error}
        busy={busy}
        canSetup={canSetup}
        request={(email,kind)=>run(()=>verification.request(email,kind),true)}
        submit={(d, mode) =>
          run(async () => {
            const signedIn = await verification.attempt(d.email, () =>
              mode === "login" ? api.login(d) : api.call(mode, d, false),
            );
            if (mode === "instructor-setup") allowSetup(false);
            if (!signedIn) return;
            if (!(await api.restore()))
              throw Error(
                "Could not restore your sign-in. Check browser cookies and make sure the API is up to date.",
              );
            channel?.postMessage("login");
            location.replace(
              roleDestination(api.isTeacher(), params.get("return")),
            );
          }, true)
        }
      />
    );

  const members = r?.members.filter((m) => m.active) || [];
  const match = (x: string) =>
    x.toLowerCase().includes(search.trim().toLowerCase());
  const avatar = <Avatar name={user} photo={profile.photo} />;
  const account = (
    <div className="settingsAccount">
      <div className="inline">
        {avatar}
        <div>
          <b>{user}</b>
          <small>{profile.admin ? "Administrator" : "Instructor"}</small>
        </div>
      </div>
      <button
        onClick={async () => {
          if (
            dirty.current &&
            !(await confirmAction(
              "Sign out and discard unsaved changes?",
              "Sign out",
            ))
          )
            return;
          try {
            await api.logout();
            dirty.current = false;
            channel?.postMessage("logout");
            location.replace("/login");
          } catch {
            notify("Unable to sign out");
          }
        }}
      >
        <LogOut />
        Sign out
      </button>
    </div>
  );
  const empty = (text: string) => (
    <div className="empty">
      {tab !== "Classes" && (
        <Clay name={parent} />
      )}
      <h3>{text}</h3>
      {search ? (
        <p>Try a shorter search or clear your filters.</p>
      ) : (
        <p>
          {
            (
              {
                "Create your first classroom to begin.":
                  "Use Create Class above, then share the invitation code with students.",
                "No students found":
                  "Share your classroom code to invite students, or choose a different enrollment filter.",
                "No enrolled students":
                  "Approve student requests in Students to start tracking grades.",
                "Waiting for submissions":
                  "Student work will appear here when it is submitted.",
                "No drafts": "Save a lesson as a draft to return to it later.",
                "No requests":
                  "When students redeem merit points, review their requests here.",
                "No matching items":
                  "Try another filter or add content to this classroom.",
              } as Record<string, string>
            )[text]
          }
        </p>
      )}
    </div>
  );
  const list = (items: React.ReactNode[], text = "No matching items") =>
    items.length ? <div className="list">{items}</div> : empty(text);
  const queue = () =>
    list(
      reviews.map(({ title, detail, value }) => (
        <a key={recordHref(value)} className="line" href={recordHref(value)}>
          <span>
            {title}
            <small>{detail}</small>
          </span>
          <ChevronRight />
        </a>
      )),
      "All caught up",
    );

  const newAction = create[tab] && !r ? "New classroom" : create[tab];
  const entry = (x: string) => (
    <button
      className="primary"
      onClick={() => {
        notify("");
        createItem(x);
      }}
    >
      <Plus />
      {x === "New classroom" ? "Create Class" : x}
    </button>
  );
  if (infoPages.includes(tab) && !user)
    return (
      <div className="publicInfo">
        <div className="publicBar">
          {brand}
          <a href={user ? "/dashboard" : "/login"}>
            {user ? "Instructor portal" : "Sign in"}
          </a>
        </div>
        <main>
          <InfoPage
            page={tab as React.ComponentProps<typeof InfoPage>["page"]}
          />
        </main>
        <Footer />
      </div>
    );
  function content() {
    if(tab==="Instructors")return profile.admin?<InstructorsPage/>:empty("Administrator access required");
    if(communityPage(tab))return <Community page={tab} resource={resource}/>;
 if(tab==="Search")return <SearchResultsPage rooms={rooms}/>;
    if (infoPages.includes(tab))
      return (
        <InfoPage page={tab as React.ComponentProps<typeof InfoPage>["page"]} />
      );
    if ((selected && !r) || (resource && !r))
      return empty("Classroom or resource unavailable");
    if (
      tab === "New lesson" ||
      tab === "Lesson editor" ||
      tab === "Assessment editor" ||
      tab === "Create assessment"
    ) {
      if (!r) return empty("Select a classroom first");
      return (
        <EditorPage
          {...{ r, parent, resource, draft, busy, dirty, run, empty }}
        />
      );
    }
    if (
      r &&
      ((tab === "Submissions" && !r.tasks.some((t) => t.id === resource)) ||
        (target &&
          ((tab === "Attendance" && !attendanceTarget(r, target)) ||
            (tab === "Students" && !r.members.some((m) => m.id === target)) ||
            (tab === "Grades" && !members.some((m) => m.id === target)) ||
            (tab === "Rewards" && !r.rewards.some((x) => x.id === target)) ||
            (tab === "Redemption requests" &&
              !r.claims.some((x) => x.id === target)))))
    )
      return (
        <p role="alert">
          This record is no longer available.{" "}
          <a href={href(tab === "Submissions" ? "Activities" : tab, r.id)}>
            Return to the list
          </a>
        </p>
      );
    if (r && tab === "Assessment results")
      return <Results room={r} id={resource} action={btn} mark={data=>run(()=>action("markAnswer",data))} busy={busy} />;
    if (tab === "Dashboard")
      return <Overview rooms={rooms} room={r?.id} create={createItem} visit={navigate} />;
    if (tab === "Analytics")
      return (
        <React.Suspense
          fallback={
            <div
              className="skeleton"
              role="status"
              aria-label="Loading analytics"
            />
          }
        >
          <Analytics rooms={rooms} />
        </React.Suspense>
      );
    if (r && tab === "Lesson viewer")
      return (
        <React.Suspense
          fallback={
            <div className="documentState" role="status">
              Loading lesson…
            </div>
          }
        >
          <LessonViewer room={r} id={resource || ""} />
        </React.Suspense>
      );
    if (tab === "Classroom" && r)
      return (
        <>
          {params.has("created") && (
            <p role="status">
              Classroom created. Share the code so students can request to join.
            </p>
          )}
          <Classroom
            instructor={user}
            room={r}
            go={navigate}
            create={createItem}
            remove={() => void removeClass(r.id)}
            regenerate={async () => {
              await action("regenerateCode", {});
              await refresh();
            }}
          />
        </>
      );
    if (tab === "Question Banks") return <Banks key={bankRefresh} />;
    if (tab === "Settings")
      return (
        <SettingsPage
          {...{
            account,
            dirty,
            profile,
            setAppearance: (appearance) =>
              profileSet((p) => ({ ...p, appearance })),
            run,
            collapsed,
            collapse: toggleNavigation,
            savingNav,
            setModal,
            busy,
            reviewCount: reviews.length,
          }}
        />
      );
    if (tab === "Classes")
      return rooms.some((x) => match(x.name)) ? (
        <ClassTable
          rooms={rooms.filter((x) => match(x.name))}
          open={(id) => navigate("Classroom", id)}
          remove={(id) => void removeClass(id)}
        />
      ) : (
        empty(
          rooms.length
            ? "No classes found"
            : "Create your first classroom to begin.",
        )
      );
    if (!r) return empty("Create your first classroom to begin.");
    const savedDrafts = drafts.filter(
      (x) =>
        x.room === r.id &&
        matchesType(x, kind) &&
        x.kind === (tab === "Lessons" ? "lesson" : "quiz") &&
        match(x.title),
    );
    const draftList = savedDrafts.length > 0 && (
      <div className="list">
        {savedDrafts.map((x) => (
          <div key={x.id} className="spread">
            <a
              className="line"
              href={href(
                tab === "Lessons" ? "Lesson editor" : "Assessment editor",
                r.id,
                x.id,
              )}
            >
              {x.title || "Untitled"}
              <small>Draft</small>
              <VisibilityStatus item={x} />
            </a>
            <VisibilityControls
              item={x}
              noun={x.kind === "lesson" ? "lesson" : "assessment"}
            />
          </div>
        ))}
      </div>
    );
    switch (tab) {
      case "Students":
        return (
          <StudentsPage
            approve={(ids) =>
              void run(() => action("approveStudents", { ids }))
            }
            {...{ r, status, segment, match, empty, btn, target }}
          />
        );
      case "Attendance":
        return (
          <AttendancePage
            target={target}
            room={r}
            requestError={msg}
            busy={busy}
            action={action}
            run={run}
            dirty={dirty}
          />
        );
      case "Lessons":
        return (
          <LessonsPage
            {...{
              r,
              status,
              segment,
              match,
              list,
              empty,
              draftList,
              busy,
              remove: (id, title) =>
                void removeRecord("deleteLesson", id, title),
            }}
          />
        );
      case "Assessments":
        return (
          <AssessmentsPage
            {...{
              r: kind
                ? {
                    ...r,
                    quizzes: r.quizzes.filter((item) =>
                      matchesType(item, kind),
                    ),
                  }
                : r,
              search,
              status,
              segment,
              draftList,
              form: editRecord,
              action,
              remove: (id, title) => {
                const assessment = r?.quizzes.find((item) => item.id === id);
                void removeRecord(
                  assessment?.type === "Exam" ? "deleteExam" : "deleteQuiz",
                  id,
                  title,
                );
              },
            }}
          />
        );
      case "Submissions":
      case "Activities":
        return (
          <ActivitiesPage
            student={params.get("student") || undefined}
            {...{
              r,
              status,
              segment,
              tab,
              resource,
              list,
              members,
              match,
              empty,
              name,
              action,
              form: editRecord,
              run,
              remove: (id, title) =>
                void removeRecord("deleteActivity", id, title),
            }}
          />
        );
      case "Grades":
        return <GradesPage {...{ r, members, match, empty, target }} />;
      case "Redemption requests":
      case "Rewards":
        return (
          <RewardsPage
            target={target}
            {...{
              r,
              tab,
              navigate,
              name,
              match,
              list,
              btn,
              form: editRecord,
              action,
            }}
          />
        );
    }
  }
  return (
    <InboxProvider><div className="portal" data-page={tab}>
 <AppHeader admin={profile.admin} user={user} parent={parent==="Assessments"?assessmentLabel(kind):parent} room={r?.id} rooms={rooms} avatar={avatar} account={account} compact={collapsed} saving={savingNav} toggle={()=>toggleNavigation(!collapsed)} refresh={()=>tab==="Question Banks"?reloadBanks(n=>n+1):run(async()=>{},true)} alerts={()=>setModal("Needs review")} pending={reviews.length>0} nested={!!section[tab]||tab==="Person"||tab==="Shared profile"}/>
 <div className="workspace">
        <VisibilityContext.Provider
          value={{
            busy,
            save: (payload, draft) =>
              void run(() =>
                draft
                  ? api.call("editor/visibility", payload)
                  : action("visibility", payload),
              ),
          }}
        >
          <main key={r?.id + tab}>
            {!infoPages.includes(tab)&&!communityPage(tab)&&!["Dashboard","Settings","Search","Instructors"].includes(tab) && (
              <PageHeader
                heading={
                  tab === "Assessments" && kind
                    ? assessmentLabel(kind)
                    : undefined
                }
                tab={tab}
                user={user}
                room={r}
                parent={section[tab]}
                resource={resource}
              >
                {r&&!section[tab]&&!["Question Banks","Analytics","Classes"].includes(tab)&&<Select aria-label="Classroom" value={r.id} onChange={e=>navigate(tab,e.target.value)}>{rooms.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select>}
{tab==="Lesson viewer"&&<ShareLink/>}
{tab === "Classroom" && r
                  ? editRecord(
                      "Edit classroom",
                      ["name", "section", "year", "semester"],
                      (d) => action("rename", d),
                      {
                        name: r.name,
                        section: r.section || "",
                        year: r.year || "",
                        semester: r.semester || "",
                      },
                    )
                  : newAction
                    ? entry(newAction)
                    : null}
              </PageHeader>
            )}
            {params.has("saved") &&
              ["Lessons", "Assessments"].includes(tab) && (
                <p role="status">Changes saved</p>
              )}
            {!modal && error}
            {success && <Toast message={success}/>}
            <React.Suspense fallback={<div className="skeleton" role="status" aria-label="Loading page" />}>
              {content()}
            </React.Suspense>
          </main>
        </VisibilityContext.Provider>
        <Footer instructor />
      </div>
      {modal && (
        <Dialog
          title={modal}
          close={() => {
            if (!busy) {
              setModal("");
              setRecord(undefined);
              notify("");
            }
          }}
        >
          {error}
          {record ? (
            <ActionForm {...record} run={run} busy={busy} />
          ) : modal === "Account" ? (
            account
          ) : modal === "Needs review" ? (
            queue()
          ) : null}
        </Dialog>
      )}
    </div></InboxProvider>
  );
}
