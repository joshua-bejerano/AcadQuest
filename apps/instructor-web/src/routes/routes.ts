import {
  recordSection,
  type RecordLink,
} from "../../../../packages/shared/search.ts";

export const routes = {
  Landing: "/",
  Login: "/login",
  "Verify email": "/verify-email",
  Dashboard: "/dashboard",
  "Student dashboard": "/student/dashboard",
  Search: "/search",
  Messages: "/messages",
  Profile: "/profile",
  Person: "/users/:id",
  "Shared profile": "/profiles/:id",
  Analytics: "/analytics",
  Classes: "/classes",
  Classroom: "/classes/:id",
  Lessons: "/lessons",
  "New lesson": "/lessons/new",
  "Lesson viewer": "/lessons/:id",
  "Lesson editor": "/lessons/:id/edit",
  Assessments: "/assessments",
  "Question Banks": "/question-banks",
  "Create assessment": "/assessments/new",
  "Assessment editor": "/assessments/:id/edit",
  "Assessment results": "/assessments/:id/results",
  Activities: "/activities",
  Submissions: "/activities/:id/submissions",
  Students: "/students",
  Instructors: "/instructors",
  Attendance: "/attendance",
  Grades: "/grades",
  Rewards: "/rewards",
  "Redemption requests": "/rewards/redemptions",
  Settings: "/settings",
  About: "/about",
  Support: "/support",
  Privacy: "/privacy",
  "Delete account": "/delete-account",
  Terms: "/terms",
} as const;
export const infoPages: readonly string[] = [
  "About",
  "Support",
  "Privacy",
  "Delete account",
  "Terms",
];
export type Page = keyof typeof routes;
export const names = Object.keys(routes) as Page[];
export function resolvePage(path: string) {
  for (const page of names) {
    const match = path.match(
      new RegExp("^" + routes[page].replace(":id", "([a-zA-Z0-9-]+)") + "/?$"),
    );
    if (match) return { page, id: match[1] };
  }
}
const studentPages: Page[] = [
  "Student dashboard",
  "Messages", "Profile", "Person", "Shared profile",
  "Search",
  "Classes",
  "Classroom",
  "Lessons",
  "Lesson viewer",
  "Assessments",
  "Activities",
  "Grades",
  "Rewards",
  "Settings",
];
export function roleDestination(teacher: boolean, target: string | null) {
  const home = teacher ? routes.Dashboard : routes["Student dashboard"];
  if (
    !target?.startsWith("/") ||
    /[\\\s]/.test(target) ||
    target.startsWith("//")
  )
    return home;
  const url = new URL(target, location.origin);
  if (url.origin !== location.origin) return home;
  const page = resolvePage(url.pathname)?.page;
  if (!page || ["Landing", "Login", "Verify email"].includes(page)) return home;
  if (!teacher && page === "Dashboard") return home + url.search;
  if (
    !infoPages.includes(page) &&
    (teacher ? page === "Student dashboard" : !studentPages.includes(page))
  )
    return home;
  return url.pathname + url.search;
}

export function href(page: string, room?: string, id?: string, q?: string) {
  if (!Object.hasOwn(routes, page)) return routes.Dashboard;
  const path = routes[page as Page].replace(
    ":id",
    encodeURIComponent(id || room || ""),
  );
  const params = new URLSearchParams();
  if (room && page !== "Classroom") params.set("class", room);
  if (q) params.set("q", q);
  return path + (params.size ? "?" + params : "");
}
export function param(key: string, value: string) {
  const url = new URL(location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  if (key === "filter" || key === "q") url.searchParams.delete("page");
  history.replaceState(null, "", url);
}

export function recordHref(record: RecordLink) {
  const { room, id, student } = record;
  const section = recordSection(record);
  if (!room) return href(section);
  if (section === "Classes") return href("Classroom", room);
  if (!id) return href(section, room);
  if (section === "Lessons") return href("Lesson viewer", room, id);
  if (section === "Assessments") return href("Assessment results", room, id);
  if (section === "Activities")
    return (
      href("Submissions", room, id) +
      (student ? "&student=" + encodeURIComponent(student) : "")
    );
  return href(section, room) + "&target=" + encodeURIComponent(id);
}
