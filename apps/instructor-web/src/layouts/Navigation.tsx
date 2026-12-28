import React from "react";
import { href } from "../routes/routes";
import { Art } from "../components/Art";
import { Check } from "lucide-react";
import {
  groups,
  studentGroups,
  icons,
  instructorNav,
  type Group,
} from "../../../../packages/shared/navigation";
import { markUrl,logoUrl } from "../../../../packages/shared/brand";
import { useDarkMode } from "../theme";

export function Brand() {
  const dark = useDarkMode();
  return (
    <div className="brand">
      <img className="brandMark" src={dark?markUrl.dark:markUrl.light} alt="" width={34} height={34}/>
      <img className="brandLogo" src={dark?logoUrl.dark:logoUrl.light} alt="Cogni" width={121} height={30}/>
    </div>
  );
}
function destination(name: string, room?: string) {
  if (name === "All tasks") return href("Assessments", room);
  if (name === "All assessments") return href("Assessments", room);
  if (name !== "Quizzes" && name !== "Exams") return href(name, room);
  return (
    href("Assessments", room) +
    (room ? "&" : "?") +
    "type=" +
    (name === "Exams" ? "Exam" : "Quiz")
  );
}

function CategoryMenu({
  group,
  student,
  parent,
  room,
}: {
  group: Group;
  student: boolean;
  parent: string;
  room?: string;
}) {
  const id = React.useId();
  const button = React.useRef<HTMLButtonElement>(null);
  const popup = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const links = student ? studentGroups[group] : groups[group];
  const active = links.some((name) => name === parent);
  React.useLayoutEffect(() => {
    if (!open) return;
    const menu = popup.current!,
      trigger = button.current!;
    function place() {
      const box = trigger.getBoundingClientRect();
      const rail = trigger.parentElement!.getBoundingClientRect();
      if (box.right <= rail.left || box.left >= rail.right)
        return menu.hidePopover();
      menu.style.setProperty("--anchor", box.left + box.width / 2 + "px");
      menu.style.top = box.bottom + 6 + "px";
      menu.style.maxHeight = Math.max(48, innerHeight - box.bottom - 16) + "px";
    }
    place();
    const rail = trigger.parentElement!;
    rail.addEventListener("scroll", place);
    window.addEventListener("resize", place);
    return () => {
      rail.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [open]);
  return (
    <>
      <button
        className="navItem"
        ref={button}
        popoverTarget={id}
        title={group}
        aria-label={group}
        aria-expanded={open}
        aria-controls={id}
        aria-current={active ? "true" : undefined}
        data-active={active || undefined}
      >
        <Art name={icons[group]} />
        <span>{group}</span>
      </button>
      <div
        id={id}
        ref={popup}
        popover="auto"
        className="navMenu"
        role="group"
        aria-label={group}
        onBeforeToggle={(event) => setOpen(event.newState === "open")}
        onBlur={(event) => {
          if (
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget) &&
            event.relatedTarget !== button.current
          )
            event.currentTarget.hidePopover();
        }}
      >
        {links.map((name) => (
          <a
            key={name}
            href={destination(name, room)}
            aria-current={parent === name ? "page" : undefined}
          >
            <Art name={icons[name]} />
            {name}
            {parent === name && <Check aria-hidden size={17} />}
          </a>
        ))}
      </div>
    </>
  );
}

const studentLabel = (name: "Dashboard" | "Settings") =>
  name === "Dashboard" ? "Home" : "Profile";

export function Navigation({
  brand,
  student = false,
  room,
  parent,
  onAccount,
  avatar,
  user,
}: {
  brand: React.ReactNode;
  student?: boolean;
  room?: string;
  parent: string;
  onAccount: () => void;
  avatar: React.ReactNode;
  user: string;
}) {
  const rail = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const nav = rail.current,
      link = nav?.querySelector<HTMLElement>(
        ".navItem[aria-current], .navItem[data-active]",
      );
    if (nav && link) {
      const bounds = nav.getBoundingClientRect(),
        tab = link.getBoundingClientRect();
      if (tab.right > bounds.right || tab.left < bounds.left)
        nav.scrollLeft +=
          tab.left - bounds.left - (bounds.width - tab.width) / 2;
    }
  }, [parent]);
  return (
    <div className="masthead">
      {brand}
      <nav
        ref={rail}
        aria-label={student ? "Student pages" : "Instructor pages"}
      >
        {instructorNav.map((name) =>
          name === "Dashboard" || name === "Settings" ? (
            <a
              className="navItem"
              key={name}
              href={href(
                student && name === "Dashboard" ? "Student dashboard" : name,
                room,
              )}
              title={student ? studentLabel(name) : name}
              aria-label={student ? studentLabel(name) : name}
              aria-current={parent === name ? "page" : undefined}
            >
              <Art name={icons[name]} />
              <span>{student ? studentLabel(name) : name}</span>
            </a>
          ) : (
            <CategoryMenu
              student={student}
              key={name}
              group={name}
              room={room}
              parent={parent}
            />
          ),
        )}
      </nav>
      <button className="profile" aria-label="Account" onClick={onAccount}>
        {avatar}
        <span>{user.split(" ")[0]}</span>
      </button>
    </div>
  );
}
