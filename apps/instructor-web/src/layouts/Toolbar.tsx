import { useEffect, useMemo, useState } from "react";
import type { Room } from "../../../../packages/shared";
import { SearchField } from "../components/SearchField";
import { workspaceSearch } from "../../../../packages/shared/search";
import { recordHref } from "../routes/routes";
import { PanelLeft, RefreshCw, Bell } from "lucide-react";
export function Toolbar({
  collapsed,
  savingNav,
  collapse,
  r,
  rooms,
  navigate,
  tab,
  parent,
  busy,
  setModal,
  refresh,
  nested,
  pending,
  desktop = false,
}: {
  collapsed: boolean;
  savingNav: boolean;
  collapse: (x: boolean) => void;
  r?: Pick<Room, "id" | "name">;
  rooms: Room[];
  navigate: (page: string, id: string) => void;
  tab: string;
  parent: string;
  busy: boolean;
  setModal: (x: string) => void;
  refresh: () => void;
  nested: boolean;
  pending: boolean;
  desktop?: boolean;
}) {
  const [shortSearch, shorten] = useState(window.innerWidth < 1100);
  useEffect(() => {
    const resize = () => shorten(window.innerWidth < 1100);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const source = useMemo(
    () =>
      workspaceSearch(rooms, true, tab === "Search" ? "Dashboard" : tab, r?.id),
    [rooms, tab, r?.id],
  );
  return (
    <header>
      <button
        disabled={savingNav}
        aria-expanded={!collapsed}
        aria-label="Toggle compact navigation"
        title="Toggle compact navigation"
        onClick={() => collapse(!collapsed)}
      >
        <PanelLeft />
      </button>
      {r && !["Question Banks", "Analytics", "Settings"].includes(tab) && (
        <select
          aria-label="Classroom"
          value={r.id}
          onChange={(e) => {
            navigate(tab === "Classes" ? "Classroom" : parent, e.target.value);
          }}
        >
          {(desktop ? [r] : rooms).map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      )}
      <div className="spacer" />
      {tab !== "Settings" && tab !== "Analytics" && !nested && (
        <SearchField
          toolbar
          source={source}
          select={(item) => location.assign(recordHref(item))}
          label="Search"
          placeholder={
            shortSearch && !desktop
              ? "Search"
              : tab === "Dashboard"
                ? "Search classes, students, or content"
                : "Search " + tab.toLowerCase()
          }
        />
      )}
      <button title="Refresh" disabled={busy} onClick={refresh}>
        <RefreshCw />
      </button>
      <button title="Notifications" onClick={() => setModal("Needs review")}>
        <Bell />
        {pending && <i />}
      </button>
    </header>
  );
}
