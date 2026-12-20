import { sectionLabel } from "../../../packages/shared/design";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import {
  BookOpen,
  ClipboardList,
  ListChecks,
  Users,
  GraduationCap,
  Gift,
  CalendarDays,
  ChevronDown,
  ChevronUp,
} from "lucide-react-native";
import type { Room } from "../../../packages/shared";
import { SubjectCover } from "../Discovery";
import { Text } from "../Type";
import { s, Row, palette as c, Progress } from "../ui";

export const sections = {
  Lessons: BookOpen,
  Assessments: ClipboardList,
  Activities: ListChecks,
  Students: Users,
  Attendance: CalendarDays,
  Grades: GraduationCap,
  Rewards: Gift,
};
const sectionArt = {
  Lessons: "books",
  Assessments: "exam",
  Activities: "notebook",
  Students: "students",
  Grades: "cap",
  Rewards: "gift",
  Attendance: "empty",
} as const;
export type Section = keyof typeof sections;
export function ClassroomOverview({
  room,
  go,
  instructor = false,
}: {
  room: Room;
  go: (section: Section) => void;
  instructor?: boolean;
}) {
  const active = room.members.filter((m) => m.active).length;
  return (
    <>
      <SubjectCover name={room.name} ratio={2.2} />
      <View style={{ gap: 6 }}>
        <Text style={s.note}>
          {[
            instructor ? active + " enrolled" : room.instructor,
            sectionLabel(room.section),
            room.semester,
            room.year,
          ]
            .filter(Boolean)
            .join(" · ") || "Classroom"}
        </Text>
      </View>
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
      <View>
        {(Object.keys(sections) as Section[])
          .filter((name) => instructor || name !== "Attendance")
          .map((name) => (
          <Row
            key={name}
            title={name}
            icon={sections[name]}
            art={sectionArt[name]}
            open={() => go(name)}
          />
        ))}
      </View>
    </>
  );
}
export function Disclosure({
  title,
  detail,
  children,
  initial = false,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
  initial?: boolean;
}) {
  const [open, toggle] = useState(initial);
  const Caret = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ borderBottomWidth: 1, borderColor: c.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => toggle(!open)}
        style={({ pressed }) => [
          s.row,
          {
            minHeight: 56,
            paddingVertical: 14,
            backgroundColor: "transparent",
            opacity: pressed ? 0.76 : 1,
          },
        ]}
      >
        <View style={[s.fill, { gap: 4 }]}>
          <Text style={s.label}>{title}</Text>
          {!!detail && <Text style={s.note}>{detail}</Text>}
        </View>
        <Caret size={20} color={c.muted} strokeWidth={1.8} />
      </Pressable>
      {open && <View style={{ gap: 12, paddingBottom: 16 }}>{children}</View>}
    </View>
  );
}
