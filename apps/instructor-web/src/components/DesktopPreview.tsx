import type { DesktopProps } from "../../../../packages/shared/DashboardMotion";
import {
  desktopHeight,
  desktopPadding,
  desktopScale,
  desktopWidth,
} from "../../../../packages/shared/imac";
import { Plus, SlidersHorizontal } from "lucide-react";
import {
  exampleClass,
  exampleDashboard,
} from "../../../../packages/shared/instructor";
import { Brand, Navigation } from "../layouts/Navigation";
import { Toolbar } from "../layouts/Toolbar";
import { PageHeader } from "../layouts/PageHeader";
import {
  DashboardSummary,
  QuickActions,
} from "../pages/dashboard/DashboardSummary";

const noop = () => {};

// Only mount presentation components here. The live analytics controller
// reads URL filters, loads private data and initializes interactive charts.
export function DesktopPreview({ scroll }: DesktopProps) {
  return (
    <div
      className="previewDesktop"
      inert
      style={
        {
          width: desktopWidth,
          height: desktopHeight,
          transform: `scale(${desktopScale})`,
          "--pad": `${desktopPadding}px`,
        } as React.CSSProperties
      }
    >
      <Navigation
        brand={<Brand />}
        room={exampleClass.id}
        parent="Dashboard"
        avatar={<span className="avatar">A</span>}
        user="Alex"
        onAccount={noop}
      />
      {scroll(
        <>
          <Toolbar
            desktop
            collapsed={false}
            savingNav={false}
            collapse={noop}
            r={exampleClass}
            rooms={[]}
            navigate={noop}
            tab="Dashboard"
            parent="Dashboard"
            busy={false}
            setModal={noop}
            refresh={noop}
            nested={false}
            pending
          />
          <main>
            <PageHeader tab="Dashboard" user="Alex">
              <button className="primary">
                <Plus />
                Create Class
              </button>
            </PageHeader>
            <div className="analytics">
              <div className="filterStrip">
                <div className="filters">
                  {["Analytics classroom", "Term"].map((label) => (
                    <label key={label}>
                      {label}
                      <select>
                        <option>All</option>
                      </select>
                    </label>
                  ))}
                </div>
                <button>
                  <SlidersHorizontal /> Filters
                </button>
              </div>
              <DashboardSummary data={exampleDashboard}>
                <QuickActions name={exampleClass.name} />
              </DashboardSummary>
            </div>
          </main>
        </>,
      )}
    </div>
  );
}
