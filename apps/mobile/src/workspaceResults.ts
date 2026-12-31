import type { Room } from "../../../packages/shared/index";
import {
  workspaceSearch,
  localSearch,
  type Suggestion,
} from "../../../packages/shared/search";

export function workspaceResults(rooms: Room[], teacher: boolean) {
  const index = workspaceSearch(rooms, teacher);
  const categories = [
    "All",
    ...(index.shortcuts ?? []).map((item) => item.label),
  ];
  // The dashboard indexes roster entries once. Grade links are scoped to active students.
  let grades: ReturnType<typeof workspaceSearch>[] | undefined;
  function find(query: string, category: string, roomId?: string) {
    const term = query.trim() || (category === "All" ? "" : category);
    if (!term || !categories.includes(category)) return [];
    if (category === "Grades") {
      grades ??= rooms.map((room) =>
        workspaceSearch([room], true, "Grades", room.id),
      );
      return grades.flatMap((source, i) =>
        !roomId || rooms[i].id === roomId ? source.all!(term) : [],
      );
    }
    const results = index.all!(term);
    return category === "All"
      ? results
      : results.filter(
          (item) =>
            item.value.section === category &&
            (!roomId || item.value.room === roomId),
        );
  }
  return { categories, find };
}

export function pageMatches<T>(items: Suggestion<T>[], query: string) {
  return query.trim() ? localSearch(items).all!(query) : items;
}

// A student's view contains public leaderboard aliases only, never member records.
export function leaderboardRows(rooms: Room[], roomId?: string) {
  const room = rooms.find((r) => r.id === roomId && r.members[0]?.active);
  return (room?.leaderboard ?? []).map((entry, rank) => ({
    title: entry.name,
    detail: "#" + (rank + 1) + " · " + entry.earned + " points",
    value: String(rank),
  }));
}
