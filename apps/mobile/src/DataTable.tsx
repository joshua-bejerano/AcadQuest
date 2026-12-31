import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { SearchField } from "./Search";
import { HeaderButton } from "./Headers";
import {
  ArrowDownAZ,
  ArrowUpZA,
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react-native";
import { layout, radius } from "./design";

// Native records stay in the screen's scroll container. Preserve source indices
// so filtering or sorting a leaderboard cannot change a student's rank.
export function DataTable<T>({
  rows,
  label,
  describe,
  render,
  initial = 0,
  search = rows.length > 10,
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
    <View style={{ gap: layout.gap }}>
      {search && (
        <SearchField
          autoFocus={false}
          escape={() => set("")}
          placeholder={"Search " + label}
          value={query}
          change={(v) => {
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
              minHeight: layout.touch,
              backgroundColor: c.surface,
              paddingLeft: layout.gap,
              paddingRight: 4,
              borderRadius: radius.field,
            },
          ]}
        >
          <Text style={[s.label, s.fill]}>
            {label} · {list.length}
          </Text>
          {rows.length > 1 && (
            <HeaderButton
              subtle
              selected={order !== 0}
              icon={
                order === 1
                  ? ArrowDownAZ
                  : order === -1
                    ? ArrowUpZA
                    : ArrowDownUp
              }
              label={
                order === 1
                  ? "Sorted A to Z. Sort Z to A"
                  : order === -1
                    ? "Sorted Z to A. Restore original order"
                    : "Sort A to Z"
              }
              action={() => {
                sort(order === 1 ? -1 : order === -1 ? 0 : 1);
                move(0);
              }}
            />
          )}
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
          <HeaderButton
            icon={ChevronLeft}
            label="Previous page"
            disabled={!current}
            action={() => move(current - 1)}
          />
          <Text accessibilityLiveRegion="polite">
            {current + 1} / {pages}
          </Text>
          <HeaderButton
            icon={ChevronRight}
            label="Next page"
            disabled={current + 1 >= pages}
            action={() => move(current + 1)}
          />
        </View>
      )}
    </View>
  );
}
