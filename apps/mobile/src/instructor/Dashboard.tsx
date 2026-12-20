import type { Destination } from "../../../../packages/shared/search";
import { displayTime } from "../../../../packages/shared/access";
import { ProgressCharts } from "./ProgressCharts";
import {
  terms,
  type Dashboard as Data,
} from "../../../../packages/shared/teaching";
import type { Room } from "../../../../packages/shared";
import { Card, Options, Summary } from "../controls";
import { Text } from "../../Type";
import { View, Pressable } from "react-native";
import { Art, Row, s, palette as c } from "../../ui";
export function Dashboard({
  data: d,
  navigate,
  go,
  review,
}: {
  data: Data;
  navigate: (tab: string) => void;
  go: (x: Destination) => void;
  review: () => void;
}) {
  return (
    <>
      <Summary
        action={(label) => {
          const key =
            label === "To grade"
              ? "pending"
              : label === "Join requests"
                ? "requests"
                : undefined;
          if (!key)
            return navigate(label === "Students" ? "Students" : "Classes");
          const record = d.next?.[key];
          if (record) go(record);
          else review();
        }}
        values={{
          "Active classes": d.classes,
          Students: d.students,
          "To grade": d.pending,
          "Join requests": d.requests,
        }}
      />
      <Text accessibilityRole="header" style={s.heading}>
        Quick actions
      </Text>
      <View
        style={[s.row, { alignItems: "stretch", flexWrap: "wrap", gap: 8 }]}
      >
        {(
          [
            ["Classes", "school", "Manage classes"],
            ["Assessments", "exam", "Assessments"],
            ["Activities", "notebook", "Submissions"],
            ["Lessons", "books", "Lessons"],
            ["Students", "students", "Students"],
            ["Rewards", "gift", "Rewards"],
          ] as const
        ).map(([key, art, title]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            onPress={() => navigate(key)}
            style={({ pressed }) => ({
              flexGrow: 1,
              flexBasis: "30%",
              minWidth: 88,
              backgroundColor: "transparent",
              opacity: pressed ? 0.76 : 1,
              paddingVertical: 12,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: 16,
              gap: 8,
              alignItems: "center",
            })}
          >
            <Art name={art} size={40} />
            <Text
              adjustsFontSizeToFit
              numberOfLines={2}
              style={{
                fontWeight: "600",
                textAlign: "center",
                fontSize: 13,
                color: c.ink,
              }}
            >
              {title}
            </Text>
          </Pressable>
        ))}
      </View>
      <ProgressCharts data={d} />
      <Card
        title={
          "Average score · " +
          (d.average === null ? "No results" : d.average + "%")
        }
      >
        {d.comparison.map((x, i) => (
          <View key={i} style={{ gap: 5 }}>
            <Text style={s.note}>
              {x.name} · {x.average === null ? "No scores" : x.average + "%"}
            </Text>
            {x.average !== null && (
              <View
                style={{ height: 9, backgroundColor: c.field, borderRadius: 6 }}
              >
                <View
                  style={{
                    height: 9,
                    width: (x.average + "%") as `${number}%`,
                    backgroundColor: c.primary,
                    borderRadius: 6,
                  }}
                />
              </View>
            )}
          </View>
        ))}
        <Text style={s.note}>Completed attempts over the past 366 days</Text>
      </Card>
      <Card title="Needs review">
        <Pressable
          accessibilityRole="button"
          onPress={review}
          style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.72 : 1 })}
        >
          <Text style={s.body}>
            {d.claims} reward requests · {d.finalize} assessments to finalize
          </Text>
          <Text>
            {d.requests} enrollment requests · {d.pending} submissions
          </Text>
        </Pressable>
      </Card>
      {[
        d.upcoming.map((x) => ({ ...x, section: "Assessments" as const })),
        d.recent,
      ].map((rows, i) => (
        <Card key={i} title={i ? "Recent activity" : "Upcoming assessments"}>
          {!rows.length && <Text style={s.note}>Nothing to show yet.</Text>}
          {rows.slice(0, 5).map((x, j) => (
            <Row
              key={j}
              title={x.title}
              detail={displayTime(x.time)}
              open={() => go(x)}
            />
          ))}
        </Card>
      ))}
    </>
  );
}
export function DashboardFilters({
  rooms,
  term,
  room,
  filter,
}: {
  rooms: Room[];
  term: string;
  room: string;
  filter: (room: string, term: string) => void;
}) {
  const names = ["All classes", ...rooms.map((r, i) => i + 1 + ". " + r.name)];
  const selected = names[rooms.findIndex((r) => r.id === room) + 1];
  return (
    <>
      <Options
        items={names}
        value={selected}
        set={(v) => {
          if (v !== selected)
            filter(rooms[names.indexOf(v) - 1]?.id || "", term);
        }}
      />
      <Options
        items={["All terms", ...terms]}
        value={term}
        set={(t) => {
          if (t !== term) filter(room, t);
        }}
      />
    </>
  );
}
