import { Layers } from "lucide-react";
import { QuickActions } from "./DashboardSummary";
import type { Room } from "../../../../../packages/shared";
import { Analytics } from "./Analytics";
export function Overview({
  rooms,
  current,
  visit,
  create,
}: {
  rooms: Room[];
  current?: Room;
  visit: (tab: string, id?: string, term?: string) => void;
  create: (x: string, roomId?: string) => void;
}) {
  return (
    <Analytics rooms={rooms}>
      {(filtered) => {
        const target = filtered ?? current;
        return target ? (
          <QuickActions
            name={target.name}
            select={(x, i) =>
              i < 3 ? create(x, target.id) : visit(x, target.id)
            }
          />
        ) : (
          <section className="agenda">
            <Layers aria-hidden />
            <div>
              <h2>No classrooms yet</h2>
              <p>
                Create a class to invite students, add lessons and start
                tracking progress.
              </p>
            </div>
          </section>
        );
      }}
    </Analytics>
  );
}
