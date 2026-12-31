import type { Section as ActivitySection } from "../../../packages/shared/activity";
import { ClassFeed } from "./ClassPosts";
import { MemberName } from "./RoleBadge";
import { motion } from "./design";
import { Reveal } from "./Motion";
import { openProfile, openConversation } from "./Directory";
import { QuickPress, useActionSheet, type QuickAction } from "./QuickActions";
import { sectionLabel } from "../../../packages/shared/design";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Ellipsis, ChevronDown, ChevronUp } from "lucide-react-native";
import type { Room } from "../../../packages/shared";
import { DetailCover } from "./Details";
import { Avatar, HeaderButton } from "./Headers";
import { Text } from "../Type";
import { s, palette as c, Progress } from "../ui";

export const sections = {
  Lessons: "lesson",
  Assessments: "exam",
  Activities: "notebook",
  Students: "students",
  Grades: "cap",
  Rewards: "gift",
  Attendance: "attendance",
} as const;
export type Section = keyof typeof sections;
export function ClassroomOverview({
  room,
  go,
  instructor = false,
  creating,
  closeCreate,
}: {
  room: Room;
  go: (section: ActivitySection, id: string) => void;
  instructor?: boolean;
  creating?: boolean;
  closeCreate?: () => void;
}) {
  return (
    <>
      <DetailCover
        kind="class"
        title={room.name}
        subtitle={
          [sectionLabel(room.section), room.semester, room.year]
            .filter(Boolean)
            .join(" · ") || "Classroom"
        }
      />
      {!instructor && (
        !!room.instructor && (
          <QuickPress
            style={s.row}
            accessibilityRole="button"
            viewLabel="View profile"
            onPress={() => openProfile(room.owner)}
            actions={[
              {
                label: "Message",
                icon: "message",
                run: () => openConversation(room.owner),
              },
            ]}
          >
            <Avatar name={room.instructor} photo={room.instructorPhoto} />
            <View style={s.fill}>
              <Text style={s.note}>Instructor</Text>
              <Text style={s.label}>{room.instructor}</Text>
            </View>
          </QuickPress>
        )
      )}
      {!instructor && room.lessons.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={s.note}>Lesson progress</Text>
          <Progress
            value={Math.round(
              (100 * room.lessons.filter((l) => l.done.length).length) /
                room.lessons.length,
            )}
          />
        </View>
      )}
      <ClassFeed key={room.id} room={room} open={go} creating={creating} closeCreate={closeCreate} />
    </>
  );
}
export function Disclosure({
  title,
  role,
  detail,
  children,
  initial = false,
  leading,
  actions,
}: {
  title: string;
  role?: string;
  detail?: string;
  children: ReactNode;
  initial?: boolean;
  leading?: ReactNode;
  actions?: QuickAction[];
}) {
  const [open, toggle] = useState(initial);
  const options = useActionSheet();
  const Caret = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ borderBottomWidth: 1, borderColor: c.line }}>
      <View style={[s.row, { gap: 4 }]}>
        <QuickPress
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          actions={actions}
          viewLabel={open ? "Collapse" : "View"}
          onPress={() => toggle(!open)}
          style={({ pressed }) => [
            s.row,
            s.fill,
            {
              minHeight: 56,
              paddingVertical: 14,
              backgroundColor: "transparent",
              opacity: pressed ? motion.pressedOpacity : 1,
            },
          ]}
        >
          {leading}
          <View style={[s.fill, { gap: 4 }]}>
            {role ? (
              <MemberName name={title} role={role} />
            ) : (
              <Text style={s.label}>{title}</Text>
            )}
            {!!detail && <Text style={s.note}>{detail}</Text>}
          </View>
          <Caret size={20} color={c.muted} strokeWidth={1.8} />
        </QuickPress>
        {!!actions?.length && (
          <HeaderButton
            label={"More actions for " + title}
            icon={Ellipsis}
            action={() => options.show(actions)}
          />
        )}
      </View>
      {options.sheet}
      {open && (
        <Reveal style={{ gap: 16, paddingBottom: 20 }}>{children}</Reveal>
      )}
    </View>
  );
}
