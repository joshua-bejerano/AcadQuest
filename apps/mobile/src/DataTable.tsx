import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { Button, Input } from "./controls";

// Native records stay in the screen's scroll container. Preserve source indices
// so filtering or sorting a leaderboard cannot change a student's rank.
export function DataTable<T>({
  rows,
  label,
  describe,
  render,
  initial = 0,
  search = false,
}: {
  rows: T[];
  label: string;
  describe: (row: T) => string;
  render: (row: T, index: number) => ReactNode;
  initial?: number;
  search?: boolean;
}) {
  const [query, set] = useState(""),
    [page, move] = useState(Math.max(0, Math.floor(initial / 10))),
    [order, sort] = useState(0);
  const list = rows
    .map((row, index) => ({ row, index, name: describe(row) }))
    .filter((x) => x.name.toLowerCase().includes(query.trim().toLowerCase()));
  if (order)
    list.sort(
      (a, b) =>
        order * a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
  const pages = Math.max(1, Math.ceil(list.length / 10)),
    current = Math.min(page, pages - 1);
  return (
    <View style={{ gap: 12 }}>
      {(search || rows.length > 10) && (
        <Input
          label={"Search " + label}
          value={query}
          set={(v) => {
            set(v);
            move(0);
          }}
        />
      )}
      {!!rows.length && (
        <View
          style={[
            s.row,
            {
              minHeight: 48,
              backgroundColor: c.surface,
              paddingHorizontal: 12,
              borderRadius: 14,
            },
          ]}
        >
          <Text style={[s.label, s.fill]}>
            {label} · {list.length}
          </Text>
          <Button
            label={order === 1 ? "A–Z" : order === -1 ? "Z–A" : "Sort"}
            onPress={() => {
              sort(order === 1 ? -1 : order === -1 ? 0 : 1);
              move(0);
            }}
          />
        </View>
      )}
      {!list.length && <Text style={s.note}>No matching records</Text>}
      {list
        .slice(current * 10, current * 10 + 10)
        .map((x) => render(x.row, x.index))}
      {pages > 1 && (
        <View
          style={[s.row, { justifyContent: "space-between", flexWrap: "wrap" }]}
        >
          <Button
            label="Previous"
            disabled={!current}
            onPress={() => move(current - 1)}
          />
          <Text accessibilityLiveRegion="polite">
            {current + 1} / {pages}
          </Text>
          <Button
            label="Next"
            disabled={current + 1 >= pages}
            onPress={() => move(current + 1)}
          />
        </View>
      )}
    </View>
  );
}
