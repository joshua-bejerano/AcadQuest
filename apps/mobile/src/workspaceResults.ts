import type { Room } from "../../../packages/shared/index";
import { workspaceSearch } from "../../../packages/shared/search";

export function workspaceResults(rooms: Room[], teacher: boolean) {
  const index = workspaceSearch(rooms, teacher);
  const categories = [
    "All",
    ...(index.shortcuts ?? []).map((item) => item.label),
  ];
  // The dashboard indexes roster entries once. Grade links are scoped to active students.
  let grades: ReturnType<typeof workspaceSearch>[] | undefined;
  function find(query: string, category: string) {
    const term = query.trim() || (category === "All" ? "" : category);
    if (!term || !categories.includes(category)) return [];
    if (category === "Grades") {
      grades ??= rooms.map((room) =>
        workspaceSearch([room], true, "Grades", room.id),
      );
      return grades.flatMap((source) => source.all!(term));
    }
    const results = index.all!(term);
    return category === "All"
      ? results
      : results.filter((item) => item.value.section === category);
  }
  return { categories, find };
}
