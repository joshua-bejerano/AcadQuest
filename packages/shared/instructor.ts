import type { Dashboard } from "./teaching";

export const quickLinks = [
  "Classes",
  "Lessons",
  "Activities",
  "Assessments",
  "Attendance",
  "Grades",
  "Question Banks",
  "Analytics",
] as const;
export function dashboardLinks(hasClass: boolean) {
  return quickLinks.filter(
    (name) =>
      hasClass ||
      name === "Classes" ||
      name === "Question Banks" ||
      name === "Analytics",
  );
}
export const quickActions = [
  ["Plus", "Create Class", "New classroom"],
  ["FileText", "Create Assessment", "Create assessment"],
  ["Layers", "Add Lesson", "New lesson"],
  ["ClipboardList", "Create Activity", "New activity"],
  ["Users", "Manage Students", "Students"],
  ["Gift", "Manage Rewards", "Rewards"],
] as const;

type Summary = Pick<Dashboard, "classes" | "students" | "average" | "pending">;
export function dashboardTotals(d: Summary) {
  return {
    "Active classes": d.classes,
    "Enrolled students": d.students,
    "Average score": d.average === null ? "No scores" : d.average + "%",
    "Awaiting grades": d.pending,
  };
}

export const exampleClass = { id: "example", name: "Applied Mathematics · A" };
export const exampleDashboard = {
  classes: 2,
  students: 32,
  average: 95.5,
  pending: 8,
  upcoming: ["Midterm Examination", "Statistics Quiz", "Final Examination"].map(
    (title, i) => ({
      room: exampleClass.id,
      id: "assessment-" + i,
      title: exampleClass.name + " · " + title,
      time: Date.UTC(2026, 11, 19 + i, 1, 30),
    }),
  ),
};
