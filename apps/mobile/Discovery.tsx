import { Sheet } from "./src/Sheet";
import {
  Image,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import {
  cover,
  sectionLabel,
  sizes,
  subjectAbbreviation,
} from "../../packages/shared/design";
import type { Room } from "../../packages/shared";
import { Text } from "./Type";
import { Art, Segments, palette as c, s, Progress } from "./ui";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react-native";
const photos = {
  art: require("../../packages/shared/assets/photos/art.jpg"),
  books: require("../../packages/shared/assets/photos/books.jpg"),
  campus: require("../../packages/shared/assets/photos/campus.jpg"),
  coding: require("../../packages/shared/assets/photos/coding.jpg"),
  learning: require("../../packages/shared/assets/photos/learning.jpg"),
  lecture: require("../../packages/shared/assets/photos/lecture.jpg"),
  library: require("../../packages/shared/assets/photos/library.jpg"),
  notes: require("../../packages/shared/assets/photos/notes.jpg"),
  science: require("../../packages/shared/assets/photos/science.jpg"),
};
export function Photo({
  name,
  ratio = 1.52,
}: {
  name: string;
  ratio?: number;
}) {
  return (
    <View
      style={{
        width: "100%",
        aspectRatio: ratio,
        borderRadius: 16,
        overflow: "hidden",
        backgroundColor: c.field,
      }}
    >
      <Image
        source={photos[cover(name)]}
        resizeMode="cover"
        style={{ position: "absolute", width: "100%", height: "100%" }}
      />
    </View>
  );
}
export function SubjectCover({ name, ratio }: { name: string; ratio: number }) {
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: "100%",
        aspectRatio: ratio,
        borderRadius: sizes.cardRadius,
        backgroundColor: c.selected,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        allowFontScaling={false}
        style={{
          fontSize: 52,
          fontWeight: "700",
          letterSpacing: -2,
          color: c.primary,
          maxWidth: "86%",
        }}
      >
        {subjectAbbreviation(name)}
      </Text>
    </View>
  );
}
export type Listing = {
  subject?: boolean;
  id: string;
  name: string;
  title: string;
  detail: string;
  open?: () => void;
  progress?: number;
  status?: string;
};
export function classroom(
  room: Room,
  open?: () => void,
  simple = false,
): Listing {
  const done = room.lessons?.filter((l) => l.done.length).length || 0;
  return {
    subject: true,
    id: room.id,
    name: room.name,
    title: room.name,
    detail: [
      room.instructor,
      sectionLabel(room.section),
      room.semester,
      room.year,
    ]
      .filter(Boolean)
      .join(" · "),
    status: open
      ? simple
        ? undefined
        : done +
          " of " +
          room.lessons.length +
          (room.lessons.length === 1 ? " lesson" : " lessons")
      : "Awaiting approval",
    progress:
      !simple && open && room.lessons.length
        ? Math.round((100 * done) / room.lessons.length)
        : undefined,
    open,
  };
}
export function Listings({
  items,
  vertical = false,
  empty = "No matches. Try another search or filter.",
}: {
  items: Listing[];
  vertical?: boolean;
  empty?: string;
}) {
  const width = useWindowDimensions().width;
  const cards = items.map((item) => (
    <Pressable
      key={item.id}
      disabled={!item.open}
      accessibilityRole="button"
      onPress={item.open}
      style={({ pressed }) => [
        { gap: 4, opacity: pressed ? 0.72 : 1 },
        !vertical && { width: Math.min(255, width * 0.66) },
      ]}
    >
      <View style={{ marginBottom: 4 }}>
        {item.subject ? (
          <SubjectCover name={item.name} ratio={vertical ? 1.84 : 1.47} />
        ) : (
          <Photo name={item.name} ratio={vertical ? 1.84 : 1.47} />
        )}
        {!item.subject && item.status && (
          <Text
            style={[
              s.label,
              {
                position: "absolute",
                left: 12,
                top: 12,
                backgroundColor: c.paper,
                borderRadius: 18,
                paddingHorizontal: 12,
                paddingVertical: 6,
                fontSize: 12,
              },
            ]}
          >
            {item.status}
          </Text>
        )}
      </View>
      <Text style={s.label}>{item.title}</Text>
      {!!item.detail && <Text style={s.note}>{item.detail}</Text>}
      {item.subject && !!item.status && (
        <Text style={s.note}>{item.status}</Text>
      )}
      {item.progress !== undefined && <Progress value={item.progress} />}
    </Pressable>
  ));
  if (!items.length) return <Text style={s.note}>{empty}</Text>;
  return vertical ? (
    <View style={{ gap: 24 }}>{cards}</View>
  ) : (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: sizes.gap }}
      style={{ flexGrow: 0 }}
    >
      {cards}
    </ScrollView>
  );
}
const coursework = {
  Classes: "school",
  Lessons: "books",
  Assessments: "exam",
  Activities: "notebook",
} as const;
const studentLinks = { ...coursework, Grades: "cap", Rewards: "gift" } as const;
const instructorLinks = {
  ...coursework,
  "Question Banks": "laptop",
  Grades: "cap",
  Students: "students",
  Attendance: "empty",
  Rewards: "gift",
} as const;
export function Categories({
  go,
  instructor = false,
}: {
  go: (label: string) => void;
  instructor?: boolean;
}) {
  const links = instructor ? instructorLinks : studentLinks;
  return (
    <ScrollView
      horizontal
      style={{
        borderBottomColor: c.line,
        borderBottomWidth: 1,
        flexGrow: 0,
      }}
      contentContainerStyle={{
        gap: 22,
        paddingBottom: 12,
      }}
      showsHorizontalScrollIndicator={false}
    >
      {Object.entries(links).map(([label, name]) => (
        <Pressable
          key={label}
          onPress={() => go(label)}
          accessibilityRole="button"
          style={({ pressed }) => ({
            alignItems: "center",
            gap: 4,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Art name={name} size={42} />
          <Text style={[s.label, { fontSize: 13 }]}>{label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
export function ClassFilters({
  value,
  set,
}: {
  value: string;
  set: (v: string) => void;
}) {
  const [draft, edit] = useState<string>();
  return (
    <>
      <Pressable
        style={[s.row, { minHeight: 44 }]}
        accessibilityRole="button"
        onPress={() => edit(value)}
      >
        <SlidersHorizontal color={c.ink} size={18} />
        <Text style={s.label}>Filters · {value}</Text>
      </Pressable>
      <Sheet
        title="Class status"
        visible={draft !== undefined}
        close={() => edit(undefined)}
      >
        <Segments
          items={["All", "Enrolled", "Pending"]}
          value={draft || "All"}
          onChange={edit}
        />
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Pressable hitSlop={10} onPress={() => edit("All")}>
            <Text style={[s.label, { textDecorationLine: "underline" }]}>
              Clear all
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              set(draft || "All");
              edit(undefined);
            }}
            style={[
              s.button,
              {
                backgroundColor: c.ink,
                borderColor: c.ink,
                paddingHorizontal: 24,
              },
            ]}
          >
            <Text style={[s.label, { color: c.paper }]}>Apply filters</Text>
          </Pressable>
        </View>
      </Sheet>
    </>
  );
}
