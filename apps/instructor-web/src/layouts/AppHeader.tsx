import {Back} from "../components/Back";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { useViewport } from "../hooks/useViewport";
import {
  Bell,
  Menu,
  MessageCircle,
  Settings,
  RefreshCw,
  Users,
  LifeBuoy,
  Search,

  PanelTop,
  UserRound,
} from "lucide-react";
import {
  adminGroups, groups,
  studentGroups,
  type Group,
} from "../../../../packages/shared/navigation";
import type { Room } from "../../../../packages/shared";
import { Brand } from "./Navigation";
import { Dialog } from "../components/Controls";
import { Clay } from "../components/Discovery";
import { Explore } from "../components/Explore";
import { href } from "../routes/routes";
import { useInbox } from "../pages/Inbox";

export function AppHeader({
  admin=false,student = false,
  user,
  parent,
  rooms,
  room,
  account,
  avatar,
  compact,
  toggle,
  saving,
  refresh,
  alerts,
  pending,
  nested = false,
}: {
  admin?:boolean; student?: boolean;
  user: string;
  parent: string;
  rooms: Room[];
  room?: string;
  account: ReactNode;
  avatar: ReactNode;
  compact: boolean;
  toggle: () => void;
  saving: boolean;
  refresh: () => void;
  alerts: () => void;
  pending: boolean;
  nested?: boolean;
}) {
  const [menu, show] = useState<Group | "Account">(),
    [search, expand] = useState(false),
    [scrolled, scroll] = useState(scrollY > 128);
  const root = useRef<HTMLElement>(null);
  const inbox = useInbox();
  const dashboard =
    parent === "Dashboard" && !location.search.includes("view=alerts");
  const home = student ? "/student/dashboard" : "/dashboard";
  const lists = student ? studentGroups : admin ? adminGroups : groups;
  const current = parent === "Student dashboard" ? "Dashboard" : parent;
  const active =
    (Object.keys(lists) as Group[]).find((k) =>
      lists[k].some((label) => label === current),
    ) || current;
  const desktop=useViewport("wide");
  const wide = !compact && (desktop || (!scrolled && (dashboard || current === "Search")));
  const link = (name: string) => {
    const type = name === "Exams" ? "Exam" : name === "Quizzes" ? "Quiz" : "";
    const section = type || name.startsWith("All ") ? "Assessments" : name;
    const id =
      student || ["Classes", "Analytics", "Question Banks", "Instructors"].includes(section)
        ? undefined
        : room;
    return href(section, id) + (type ? (id ? "&" : "?") + "type=" + type : "");
  };
  useEffect(()=>{
    const header=root.current;
    if(!header)return;
    const observer=new ResizeObserver(()=>{
      document.documentElement.style.setProperty("--header-space", header.offsetHeight+"px");
    });
    observer.observe(header);
    return ()=>{observer.disconnect();document.documentElement.style.removeProperty("--header-space")};
  },[]);
  useEffect(() => {
    const onScroll = () =>
      scroll((prev) => (prev ? scrollY > 8 : scrollY > 112));
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        show(undefined);
        expand(false);
      }
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        const target = root.current?.querySelector<HTMLElement>(
          ".topTabs button[aria-expanded=true],.headActions button[aria-expanded=true],.find",
        );
        show(undefined);
        expand(false);
        target?.focus();
      }
    };
    window.addEventListener("scroll", onScroll);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  function menuKeys(e: React.KeyboardEvent<HTMLElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) || mobile)
      return;
    const el = e.target as HTMLElement;
    const popup = el.closest(".flyout");
    if (!popup && !el.matches("button[aria-expanded]")) return;
    e.preventDefault();
    if (!popup && el.getAttribute("aria-expanded") === "false") el.click();
    requestAnimationFrame(() => {
      const options = Array.from(
        (popup || root.current)?.querySelectorAll<HTMLElement>(
          ".flyout a,.flyout button:enabled",
        ) || [],
      );
      if (!options.length) return;
      const current = options.indexOf(el);
      const next =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? options.length - 1
            : e.key === "ArrowDown"
              ? (current + 1) % options.length
              : current <= 0
                ? options.length - 1
                : current - 1;
      options[next]?.focus();
    });
  }
  function open(name: typeof menu) {
    expand(false);
    show(menu === name ? undefined : name);
  }
  const links =
    menu && menu !== "Account"
      ? lists[menu].map((name) => (
          <a
            key={name}
            href={link(name)}
            aria-current={current === name ? "page" : undefined}
          >
            <Clay name={name} />
            {name}
          </a>
        ))
      : null;
  const accountLinks = (
    <>
      {account}

      <a href="/profile">
        <UserRound />
        My profile
      </a>
      <a href="/settings">
        <Settings />
        Account settings
      </a>
      <a href="/search?scope=users">
        <Users />
        Find people
      </a>
      <hr />
      <button
        title="Toggle compact navigation"
        aria-pressed={compact}
        disabled={saving}
        onClick={toggle}
      >
        <PanelTop />
        Compact navigation
      </button>
      <button
        onClick={() => {
          show(undefined);
          refresh();
        }}
      >
        <RefreshCw />
        Refresh
      </button>
      <a href="/support">
        <LifeBuoy />
        Support
      </a>
    </>
  );
  const tabs = (
    <>
      <a
        href={home}
        aria-label={student ? "Home" : "Dashboard"}
        aria-current={active === "Dashboard" ? "page" : undefined}
      >
        <Clay name="home" />
        <span>{student ? "Home" : "Dashboard"}</span>
      </a>
      {(Object.keys(lists) as Group[]).map((name) => (
        <div className="navChoice" key={name}>
          <button
            aria-label={name}
            aria-expanded={menu === name}
            aria-current={active === name ? "true" : undefined}
            onClick={() => open(name)}
          >
            <Clay name={name} />
            <span>{name}</span>
          </button>
          {menu === name && <div className="flyout">{links}</div>}
        </div>
      ))}
    </>
  );
  const mobile = useViewport("mobile");
  const minimal = ["Settings", "Messages"].includes(current);
  return (
    <header
      onKeyDown={menuKeys}
      ref={root}
      className={
        "appHeader" +
        (wide && !minimal ? " wide" : "") +
        (!compact && (dashboard || current === "Search") ? " canExpand" : "") +
        (search ? " searching" : "") +
        (scrolled ? " scrolled" : "") +
        (desktop&&!minimal&&!compact?" responsiveNav":"")
      }
      onBlur={(e) => {
        if (
          e.relatedTarget &&
          !e.currentTarget.contains(e.relatedTarget as Node)
        ) {
          show(undefined);
          expand(false);
        }
      }}
    >
      <div className={"headRow" + (dashboard ? " dashboardHead" : "")}>
        {dashboard && !nested && (
          <a className="mobileUser" href="/profile">
            {avatar}
            <strong>{user}</strong>
          </a>
        )}
        <div className="headStart">
        {nested && <Back fallback={room&&student ? href("Classroom",room) : ["Person","Shared profile","Dashboard"].includes(parent)?home:link(parent)}/> }
        <a href={home} className="homeBrand" aria-label="Cogni">
          <Brand />
        </a>
        </div>
        {!minimal && (
          <nav
            aria-label={student ? "Student pages" : "Instructor pages"}
            className="topTabs" inert={desktop&&scrolled&&!compact}
          >
            {tabs}
          </nav>
        )}
        <div className="headActions">
          {current === "Settings" ? (
            <a className="chip" href={home}>
              Done
            </a>
          ) : (
            <>
              {!minimal && !wide && (
                <button
                  className="round find"
                  aria-label="Open search"
                  onClick={() => {
                    show(undefined);
                    expand(true);
                  }}
                >
                  <Search />
                </button>
              )}
              <button
                className="round"
                title="Notifications"
                aria-label="Notifications"
                onClick={alerts}
              >
                <Bell />
                {pending && <i />}
              </button>
              <a
                className="round"
                href="/messages"
                aria-label={
                  "Messages" +
                  (inbox.items?.some((x) => x.unread)
                    ? ", " +
                      inbox.items.reduce((n, x) => n + x.unread, 0) +
                      " unread"
                    : "")
                }
              >
                <MessageCircle />
                {inbox.items?.some((x) => x.unread > 0) && <i />}
              </a>
              <a
                className="profileLink"
                href="/profile"
                aria-label="My profile"
              >
                {avatar}
              </a>
              <button
                className="round"
                aria-expanded={menu === "Account"}
                aria-label="Account menu"
                onClick={() => open("Account")}
              >
                <Menu />
              </button>
              {menu === "Account" && (
                <div className="flyout accountMenu">{accountLinks}</div>
              )}
            </>
          )}
        </div>
      </div>
      {!minimal && (
        <Explore
          {...{ rooms, student, search }}
          open={() => {
            show(undefined);
            expand(true);
          }}
          close={() => expand(false)}
        />
      )}
      {!nested && !minimal && current !== "Search" && (
        <nav
          className="glassDock"
          aria-label="Mobile navigation"
          style={
            {
              "--index": [
                "Dashboard",
                ...Object.keys(lists),
                "Profile",
              ].indexOf(menu && menu !== "Account" ? menu : active),
            } as React.CSSProperties
          }
        >
          <i aria-hidden />
          {tabs}
          <a
            href="/profile"
            aria-label="Profile"
            aria-current={current === "Profile" ? "page" : undefined}
          >
            <Clay name="Profile" />
          </a>
        </nav>
      )}
      {menu && mobile && (
        <Dialog title={menu} close={() => show(undefined)}>
          <div className="sheetLinks">
            {menu === "Account" ? accountLinks : links}
          </div>
        </Dialog>
      )}
    </header>
  );
}
