import type React from "react";
import { greeting } from "../../../../packages/shared/design";
import type { Room } from "../../../../packages/shared";
import { ArrowLeft } from "lucide-react";
import { href } from "../routes/routes";
import { Invitation } from "../features/classrooms/Invitation";
const descriptions: Record<string, string> = {
  Classes: "Manage your classrooms and enrollments.",
  Dashboard: "Track progress and plan your next class.",
  Activities: "Assign work and review submissions.",
  Rewards: "Manage classroom privileges and merit costs.",
  Students: "Review enrollment and manage access.",
  Attendance: "Mark attendance and review past sessions.",
  Grades: "Review scores and participation.",
  Lessons: "Organize learning materials and drafts.",
  "Question Banks":
    "Organize questions by topic and reuse them in assessments.",
  Assessments: "Build quizzes and exams, then review results.",
  Settings: "Manage your profile and navigation preferences.",
  Submissions: "Review student work and give feedback.",
  "Redemption requests": "Approve requests and verify student vouchers.",
  "Assessment results": "Review attempts and individual scores.",
};
export function PageHeader({
  tab,
  user,
  room,
  children,
  parent,
  resource,
}: {
  parent?: string;
  resource?: string;
  tab: string;
  user: string;
  room?: Room;
  children: React.ReactNode;
}) {
  const title =
    tab === "Dashboard"
      ? greeting(new Date().getHours()) + ", " + user.split(" ")[0]
      : tab === "Lesson viewer"
        ? room?.lessons.find((l) => l.id === resource)?.title ||
          "Lesson unavailable"
        : tab === "Classroom"
          ? room?.name || tab
          : tab;
  return (
    <div className="spread pageHeading">
      <div>
        <div className="titleRow">
          {parent && (
            <a
              className="backLink"
              href={href(parent, room?.id)}
              aria-label={"Back to " + parent}
            >
              <ArrowLeft aria-hidden />
            </a>
          )}
          <h1 title={title}>{title}</h1>
        </div>
        {descriptions[tab] && <small>{descriptions[tab]}</small>}
        {room &&
          ["Students", "Lessons", "Activities", "Assessments"].includes(
            tab,
          ) && <Invitation room={room} />}
      </div>
      {children}
    </div>
  );
}
