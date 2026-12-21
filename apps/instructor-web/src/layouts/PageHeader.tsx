import type React from "react";
import { greeting } from "../../../../packages/shared/design";
import type { Room } from "../../../../packages/shared";
import { ArrowLeft } from "lucide-react";
import { href } from "../routes/routes";
import { Invitation } from "../features/classrooms/Invitation";
export function PageHeader({
  heading,
  tab,
  user,
  room,
  children,
  parent,
  resource,
}: {
  heading?: string;
  parent?: string;
  resource?: string;
  tab: string;
  user: string;
  room?: Room;
  children?: React.ReactNode;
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
        {room &&
          ["Students", "Lessons", "Activities", "Assessments"].includes(
            tab,
          ) && <Invitation room={room} />}
      </div>
      {children}
    </div>
  );
}
