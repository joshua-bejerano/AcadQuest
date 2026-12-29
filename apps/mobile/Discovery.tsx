import { openProfile, openConversation } from "./src/Directory";
import { QuickPress, type QuickAction } from "./src/QuickActions";
import { FormSheet } from "./src/Sheet";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { sectionLabel } from "../../packages/shared/design";
import type { Room } from "../../packages/shared";
import { Text } from "./Type";
import { Button, Segments, palette as c, s, Progress } from "./ui";
import { useState } from "react";

import {
  layout,
  ratio as ratios,
  radius,
  typography as t,
  elevation,
  symbols,
} from "./src/design";
import { ChevronRight, SlidersHorizontal } from "lucide-react-native";
import {
  IllustrationCover,
  subject,
  type CoverKind,
} from "./src/Illustrations";
import { Clay } from "./src/Category";
export function Thumbnail({ name, kind }: { name: string; kind?: CoverKind }) {
  return (
    <View style={{ width: layout.thumbnail }}>
      <IllustrationCover name={name} kind={kind} ratio={1} small />
    </View>
  );
}
export function SectionHeading({
  title,
  open,
}: {
  title: string;
  open?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={open ? "button" : "header"}
      accessibilityLabel={open ? "View all " + title : title}
      disabled={!open}
      onPress={open}
      style={({ pressed }) => [
        s.row,
        { gap: 4, minHeight: 44, transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <Text style={s.heading}>{title}</Text>
      {!!open && <ChevronRight size={symbols.small} color={c.ink} />}
    </Pressable>
  );
}
export function Resume({
  title,
  detail,
  name,
  progress,
  open,
}: {
  title: string;
  detail: string;
  name: string;
  progress: number;
  open: () => void;
}) {
  return (
    <QuickPress
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [
        s.row,
        elevation(c),
        {
          gap: 16,
          padding: 16,
          backgroundColor: c.surface,
          borderRadius: radius.feature,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={[s.fill, { gap: 4 }]}>
        <Text style={[t.caption, { color: c.accent, fontWeight: "600" }]}>
          Continue learning
        </Text>
        <Text style={s.label}>{title}</Text>
        <Text style={s.note}>{detail}</Text>
        <Progress value={progress} />
      </View>
      <View style={{ backgroundColor:c.accent, padding:8,borderRadius:radius.media }}>
        <Clay name={subject(name, "lesson")} size={64} />
      </View>
    </QuickPress>
  );
}
export type Listing = {
  id: string;
  name: string;
  title: string;
  detail: string;
  open?: () => void;
  progress?: number;
  status?: string;
  actions?: QuickAction[];
  kind?: CoverKind;
};
export function classroom(room: Room, open?: () => void): Listing {
  const done = room.lessons?.filter((l) => l.done.length).length || 0;
  return {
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
      ? done +
        " of " +
        room.lessons.length +
        (room.lessons.length === 1 ? " lesson" : " lessons")
      : "Awaiting approval",
    progress:
      open && room.lessons.length
        ? Math.round((100 * done) / room.lessons.length)
        : undefined,
    open,
    actions:
      open && room.instructor
        ? [
            {
              label: "View instructor",
              icon: "person",
              run: () => openProfile(room.owner),
            },
            {
              label: "Message instructor",
              icon: "message",
              run: () => openConversation(room.owner),
            },
          ]
        : [],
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
  const { width, fontScale } = useWindowDimensions();
  if (!items.length) return <Text style={s.note}>{empty}</Text>;
  const available = Math.min(width, layout.nativePageWidth) - 2 * layout.gutter;
  const compact = items.length > 1 && (!vertical || width / fontScale >= 340);
  const cardWidth = vertical
    ? "48%"
    : Math.min(246, available * (fontScale > 1.18 ? 0.75 : 0.475));
  const cards = items.map((item) => {
    const badge = item.status && item.status.length < 19 ? item.status : null;
    return (
      <QuickPress
        key={item.id}
        disabled={!item.open}
        accessibilityRole={item.open ? "button" : undefined}
        actions={item.actions}
        onPress={item.open}
        style={({ pressed }) => ({
          gap: 4,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          width: compact ? cardWidth : "100%",
        })}
      >
        <View style={{ marginBottom: 4 }}>
          <IllustrationCover
            badge={!!badge}
            kind={item.kind}
            name={item.name}
            ratio={compact ? ratios.tile : ratios.wide}
          />
          {badge && (
            <View
              style={{
                position: "absolute",
                left: 10,
                top: 10,
                maxWidth: "88%",
                backgroundColor: c.paper,
                borderRadius: radius.pill,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text style={[t.caption, { fontWeight: "600", fontSize: 12 }]}>
                {badge}
              </Text>
            </View>
          )}
        </View>
        <Text style={compact ? t.card : s.label}>{item.title}</Text>
        {!!item.detail && (
          <Text style={[t.caption, { color: c.muted }]}>{item.detail}</Text>
        )}
        {!!item.status && !badge && <Text style={s.note}>{item.status}</Text>}
        {item.progress !== undefined && <Progress value={item.progress} />}
      </QuickPress>
    );
  });
  if (vertical || !compact)
    return (
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          rowGap: 24,
          justifyContent: "space-between",
        }}
      >
        {cards}
      </View>
    );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        gap: layout.gap,
        paddingHorizontal: layout.gutter,
      }}
      style={{ flexGrow: 0, marginHorizontal: -layout.gutter }}
    >
      {cards}
    </ScrollView>
  );
}
export function LessonRail({
  rooms,
  visit,
  all,
}: {
  rooms: Room[];
  visit: (room: Room, id: string) => void;
  all?: () => void;
}) {
  const items = rooms.flatMap((room) =>
    room.lessons.map((l) => ({
      id: room.id + "/" + l.id,
      title: l.title,
      detail: room.name,
      name: l.title,
      kind: "lesson" as const,
      open: () => visit(room, l.id),
    })),
  );
  if (!items.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <SectionHeading
        title={all ? "Lessons" : "Teaching materials"}
        open={all}
      />
      <Listings items={all ? items.slice(0, 8) : items} />
    </View>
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
      <FormSheet
        footer={
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Pressable hitSlop={10} onPress={() => edit("All")}>
              <Text style={[s.label, { textDecorationLine: "underline" }]}>
                Clear all
              </Text>
            </Pressable>
            <Button
              primary
              label="Apply filters"
              onPress={() => {
                set(draft || "All");
                edit(undefined);
              }}
            />
          </View>
        }
        title="Class status"
        visible={draft !== undefined}
        close={() => edit(undefined)}
      >
        <Segments
          items={["All", "Enrolled", "Pending"]}
          value={draft || "All"}
          onChange={edit}
        />
      </FormSheet>
    </>
  );
}
