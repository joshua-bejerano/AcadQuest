import { href } from "../routes/routes";
import type React from "react";
import { greeting } from "../../../../packages/shared/design";
import type { Room } from "../../../../packages/shared";

import { Invitation } from "../features/classrooms/Invitation";
export function PageHeader({
  heading,
  tab,
  user,
  room,
  children,
  classroom,

  resource,
}: {
  heading?: string;
  parent?: string;
  resource?: string;
  tab: string;
  user: string;
  room?: Room;
  children?: React.ReactNode;
  classroom?: React.ReactNode;
}) {
  const title =
    tab === "Dashboard"
      ? greeting(new Date().getHours()) + ", " + user.split(" ")[0]
      : tab === "Lesson viewer"
        ? room?.lessons.find((l) => l.id === resource)?.title ||
          "Lesson unavailable"
        : tab === "Classroom"
          ? room?.name || tab
          : heading || tab;
  return (
    <div className="spread pageHeading">
      <div className="pageIdentity">
        <div className="titleRow">
          <h1 title={title}>{title}</h1>
          {room &&
            ["Students", "Lessons", "Activities", "Assessments"].includes(
              tab,
            ) && <Invitation room={room} />}
        </div>
        {classroom}
      </div>
      {tab === "Assessments" && (
        <a className="bankShortcut" href={href("Question Banks")}>
          Question Banks
        </a>
      )}
      {children}
    </div>
  );
}
