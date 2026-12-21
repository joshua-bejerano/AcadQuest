import {
  ChevronRight,
  ClipboardList,
  Plus,
  Users,
  FileText,
  Layers,
  Gift,
} from "lucide-react";
import {
  dashboardLinks,
  quickActions,
} from "../../../../../packages/shared/instructor";
import { icons } from "../../../../../packages/shared/navigation";
import { Art } from "../../components/Art";
import { href } from "../../routes/routes";

const actions = { ClipboardList, Plus, Users, FileText, Layers, Gift };

export function Overview({
  room,
  create,
  visit,
}: {
  room?: string;
  create: (name: string) => void;
  visit: (name: string) => void;
}) {
  return (
    <div className="dashboardLinks">
      <section aria-labelledby="quick-links">
        <h2 id="quick-links">Quick Links</h2>
        <div className="quickLinks">
          {dashboardLinks(!!room).map((name) => (
            <a key={name} href={href(name, room)}>
              <Art name={icons[name]} />
              <span>{name}</span>
              <ChevronRight size={16} aria-hidden />
            </a>
          ))}
        </div>
      </section>
      <section aria-labelledby="quick-actions">
        <h2 id="quick-actions">Quick Actions</h2>
        <div className="shortcuts">
          {quickActions.map(([icon, label, action]) => {
            if (!room && action !== "New classroom") return null;
            const Icon = actions[icon];
            return (
              <button
                key={action}
                className={action === "New classroom" ? "primary" : undefined}
                onClick={() =>
                  action === "Students" || action === "Rewards"
                    ? visit(action)
                    : create(action)
                }
              >
                <Icon aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
