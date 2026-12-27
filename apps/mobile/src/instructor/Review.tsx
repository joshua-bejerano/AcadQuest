import type { QuickAction } from "../QuickActions";
import type {
  Destination,
  Suggestion,
} from "../../../../packages/shared/search";
import { sectionLabel } from "../../../../packages/shared/design";
import { Category } from "../Category";
import { type Section } from "../Classroom";
import { Listings } from "../../Discovery";
import { Text } from "../../Type";
import { Row, s } from "../../ui";
import type { Room } from "../../../../packages/shared";

type Visit = (r: Room, section?: Section, id?: string) => void;
export function Review({
  items,
  open,
}: {
  items: Suggestion<Destination>[];
  open: (value: Destination) => void;
}) {
  return (
    <>
      <Text style={s.heading}>Needs review</Text>
      {items.length ? (
        items.map(({ title, detail, value }) => (
          <Row
            key={[value.room, value.section, value.id, value.student].join("/")}
            title={title}
            detail={detail}
            leading={
              <Category
                name={value.section === "Classes" ? "Students" : value.section}
              />
            }
            open={() => open(value)}
          />
        ))
      ) : (
        <Text style={s.note}>You’re all caught up.</Text>
      )}
    </>
  );
}
export function ClassListings({
  actions,
  rooms,
  visit,
}: {
  rooms: Room[];
  visit: Visit;
  actions: (room: Room) => QuickAction[];
}) {
  return (
    <Listings
      vertical
      items={rooms.map((r) => ({
        id: r.id,
        actions: actions(r),

        title: r.name,
        name: r.name,
        detail: [
          r.members.filter((m) => m.active).length + " enrolled",
          sectionLabel(r.section),
          r.semester,
          r.year,
        ]
          .filter(Boolean)
          .join(" · "),
        open: () => visit(r),
      }))}
    />
  );
}
