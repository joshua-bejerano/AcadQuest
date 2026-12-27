import { openProfile, openConversation } from "./Directory";
import { QuickPress, type QuickAction } from "./QuickActions";
import { sectionLabel } from "../../../packages/shared/design";
import { useState, type ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import type { Room } from "../../../packages/shared";
import { DetailCover } from "./Details";
import { Avatar } from "./Headers";
import { Text } from "../Type";
import { s, Row, palette as c, Progress } from "../ui";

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
}: {
  room: Room;
  go: (section: Section) => void;
  instructor?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale < 340;
  const active = room.members.filter((m) => m.active).length;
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
      <View
        style={[
          s.row,
          {
            flexDirection: stack ? "column" : "row",
            alignItems: "stretch",
            paddingVertical: 16,
            borderColor: c.line,
            borderBottomWidth: 1,
          },
        ]}
      >
        {[
          [
            room.lessons.length,
            room.lessons.length === 1 ? "Lesson" : "Lessons",
          ],
          [
            room.tasks.length,
            room.tasks.length === 1 ? "Activity" : "Activities",
          ],
          [
            room.quizzes.length,
            room.quizzes.length === 1 ? "Assessment" : "Assessments",
          ],
        ].map(([value, label], i) => (
          <View
            key={label}
            style={[
              stack ? s.row : s.fill,
              {
                alignItems: "center",
                borderLeftWidth: !stack && i ? 1 : 0,
                borderColor: c.line,
              },
            ]}
          >
            <Text style={s.heading}>{value}</Text>
            <Text style={[s.note, { textAlign: "center" }]}>{label}</Text>
          </View>
        ))}
      </View>
      {instructor ? (
        <Text style={s.label}>{active} enrolled</Text>
      ) : (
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
      <View>
        {(Object.keys(sections) as Section[])
          .filter((name) => instructor || name !== "Attendance")
          .map((name) => (
            <Row
              key={name}
              title={name}
              art={sections[name]}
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
  leading,
  actions,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
  initial?: boolean;
  leading?: ReactNode;
  actions?: QuickAction[];
}) {
  const [open, toggle] = useState(initial);
  const Caret = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ borderBottomWidth: 1, borderColor: c.line }}>
      <QuickPress
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        actions={actions}
        viewLabel={open ? "Collapse" : "View"}
        onPress={() => toggle(!open)}
        style={({ pressed }) => [
          s.row,
          {
            minHeight: 56,
            paddingVertical: 14,
            backgroundColor: "transparent",
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        {leading}
        <View style={[s.fill, { gap: 4 }]}>
          <Text style={s.label}>{title}</Text>
          {!!detail && <Text style={s.note}>{detail}</Text>}
        </View>
        <Caret size={20} color={c.muted} strokeWidth={1.8} />
      </QuickPress>
      {open && <View style={{ gap: 12, paddingBottom: 16 }}>{children}</View>}
    </View>
  );
}
