import type { Category } from "./illustrations";

export const groups = {
  Learning: ["Classes", "Lessons", "Activities"],
  Assessments: ["All assessments", "Quizzes", "Exams", "Question Banks"],
  Records: ["Students", "Attendance", "Grades", "Rewards", "Analytics"],
} as const;
export const adminGroups = {...groups, Records: ["Instructors", ...groups.Records]} as const;
export type Group = keyof typeof groups;
export const instructorNav = [
  "Dashboard",
  "Learning",
  "Assessments",
  "Records",
  "Settings",
] as const;
export const studentGroups = {
  Learning: groups.Learning,
  Assessments: ["All tasks", "Quizzes", "Exams"],
  Records: ["Grades", "Rewards"],
} as const;
export const icons: Record<string, Category> = {
  Analytics: "Dashboard",
  Dashboard: "Dashboard",
  Home: "Dashboard",
  Learning: "Lessons",
  Records: "Grades",
  Classes: "Classes",
  Lessons: "Lessons",
  Activities: "Activities",
  Assessments: "Assessments",
  "All assessments": "Assessments",
  "All tasks": "Activities",
  Quizzes: "Quizzes",
  Exams: "Assessments",
  "Question Banks": "Materials",
  Students: "Students",
  Instructors: "Students",
  Attendance: "Calendar",
  Grades: "Grades",
  Rewards: "Rewards",
  Settings: "Settings",
  Profile: "Students",
};

export function assessmentType(value?: string | null) {
  return value === "Exam" || value === "Quiz" ? value : undefined;
}
export function assessmentLabel(type?: string) {
  return type === "Exam"
    ? "Exams"
    : type === "Quiz"
      ? "Quizzes"
      : "All assessments";
}
export function matchesType(item: { type?: string }, type?: string) {
  return !type || (item.type || "Quiz") === type;
}
