import {
  assessmentLabel,
  groups,
  studentGroups,
} from "../../packages/shared/navigation.ts";

// Detail screens are stack siblings of the tabs, so their parent is explicit.
const student: Record<string, string> = {
  "/": "Home",
  "/alerts": "Home",
  "/classes": "Classes",
  "/classroom": "Classes",
  "/students": "Classes",
  "/join-a-class": "Classes",
  "/lesson": "Lessons",
  "/lessons": "Lessons",
  "/all-lessons": "Lessons",
  "/activity": "Activities",
  "/activities": "Activities",
  "/assessments": "All tasks",
  "/quiz": "Quizzes",
  "/grades": "Grades",
  "/my-grades": "Grades",
  "/rewards": "Rewards",
  "/class-rewards": "Rewards",
  "/reward-details": "Rewards",
  "/profile": "Profile",
  "/personal-information": "Profile",
  "/about": "Profile",
  "/search": "Home",
};
const instructor: Record<string, string> = {
  "/instructors": "Instructors",
  "/instructor": "Dashboard",
  "/instructor/classes": "Classes",
  "/instructor/activities": "Activities",
  "/instructor/profile": "Profile",
  "/instructor/analytics": "Analytics",
  "/teaching-lesson": "Lessons",
  "/search": "Dashboard",
};
export function navigationPage(
  path: string,
  teacher: boolean,
  params: { view?: string; type?: string; section?: string },
) {
  const { view, type, section } = params;
  if (!teacher) {
    if (path === "/tasks")
      return view && ["Activities", "Quizzes", "Exams"].includes(view)
        ? view
        : "All tasks";
    if (path === "/quiz" && type === "Exam") return "Exams";
    return student[path] || "Home";
  }
  if (path === "/instructor/assessments")
    return view === "banks" ? "Question Banks" : assessmentLabel(type);
  if (path === "/teaching-class") {
    if (section === "Assessments") return assessmentLabel(type);
    if (
      section &&
      Object.values(groups).some((items) =>
        items.some((name) => name === section),
      )
    )
      return section;
    return "Classes";
  }
  return instructor[path] || "Dashboard";
}
export function navigationParent(page: string, teacher: boolean) {
  if (teacher && page === "Instructors") return "Records";
  const menus = teacher ? groups : studentGroups;
  return (
    Object.entries(menus).find(([, items]) =>
      items.some((item: string) => item === page),
    )?.[0] || page
  );
}
