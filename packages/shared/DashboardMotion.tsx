import type { ComponentType, ReactNode } from "react";
import type { CaptionProps, Frame, LayerProps, Parts } from "./Showcase";
import type { colors } from "./design";
import {
  desktopHeight,
  desktopPadding,
  desktopWidth,
  desktopScale,
} from "./imac";
import { exampleClass } from "./instructor";

// The actual dashboard keeps the navigation pinned as the analytics grid
// scrolls into view. Draw its sample series once, without a live chart runtime.
const nav = 82;
const chartTop = 790;
const chartScroll = 574;
const detailScroll = 683;
const distribution = [2, 3, 6, 10, 20];
const bar = 3;
const barX = 745 + bar * 126;
const barTop = 552 - distribution[bar] * 8;
const scores = [58, 76, 68, 84, 78, 96];
const points = scores.map((score, i) => [56 + i * 118, 250 - score * 1.9]);
const pointer =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 36"><path d="M2 2L25 23H15L21 32L15 35L9 24L2 31Z" fill="#151515" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>';
export type DesktopProps = { scroll: (content: ReactNode) => ReactNode };

export function DashboardMotion({
  Box,
  Label,
  Vector,
  c,
  children,
}: {
  Box: ComponentType<LayerProps>;
  Label: ComponentType<CaptionProps>;
  Vector: ComponentType<{ xml: string; w: number; h: number }>;
  c: typeof colors;
  children: ReactNode;
}) {
  const text = (
    x: number,
    y: number,
    value: string,
    size = 16,
    bold = false,
    color = c.ink,
  ) => <Label {...{ x, y, size, bold, color }}>{value}</Label>;
  const plot = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 670 270">
    ${[0, 25, 50, 75, 100].map((n) => `<path d="M56 ${250 - n * 1.9}h590" stroke="${c.line}"/>`).join("")}
    <polyline fill="none" stroke="${c.accent}" stroke-width="3" points="${points.map((p) => p.join(",")).join(" ")}"/>
    ${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" stroke="${c.accent}" stroke-width="2" fill="${c.canvas}"/>`).join("")}
  </svg>`;
  return (
    <Box y={nav} w={desktopWidth} h={desktopHeight - nav}>
      <Box
        w={desktopWidth}
        h={1480}
        frames={[
          [0, 0],
          [2.15, 0],
          [4.9, -chartScroll],
          [10, -chartScroll],
          [12.4, -detailScroll],
          [17.45, -detailScroll],
          [20.9, 0],
          [24, 0],
        ]}
      >
        {children}
        <Box
          x={desktopPadding}
          y={chartTop}
          w={desktopWidth - 2 * desktopPadding}
          h={670}
        >
          {text(0, 0, "Assessment performance", 21, true)}
          <Box w={670} h={270}>
            <Vector xml={plot} w={670} h={270} />
            <Box
              x={45}
              y={48}
              w={625}
              h={210}
              fill={c.canvas}
              frames={[
                [2.5, 0],
                [4.95, 0, 1, 1, 625],
                [22, 0, 1, 1, 625],
                [23, 0],
              ]}
            />
          </Box>
          {[0, 25, 50, 75, 100].map((n) => (
            <Label key={n} x={4} y={241 - n * 1.9} color={c.muted} size={14}>
              {n}%
            </Label>
          ))}
          {points.map(([x], i) => (
            <Label key={x} x={x - 38} y={259} size={14} color={c.muted}>
              2026-12-{10 + i}
            </Label>
          ))}
          {text(708, 0, "Classroom averages", 21, true)}
          {[exampleClass.name, "Academic English · B"].map((name, i) => (
            <Box key={name} x={708} y={56 + i * 74} w={666} h={60}>
              {text(0, 0, name)}
              {text(612, 0, i ? "95%" : "96%", 16, true)}
              <Box y={34} w={666} h={9} r={5} fill={c.field}>
                <Box
                  w={i ? 633 : 639}
                  h={9}
                  fill={c.primary}
                  frames={[
                    [3 + i * 0.22, 0, 1, 1, -640],
                    [5 + i * 0.22, 0],
                    [22, 0],
                    [23, 0, 1, 1, -640],
                  ]}
                />
              </Box>
            </Box>
          ))}
          {text(0, 327, "Activity submissions", 21, true)}
          <Box y={378} w={672} h={24} r={12}>
            {[c.accent, c.muted, c.warning, c.danger].map((color, i) => (
              <Box
                key={color}
                x={[0, 462, 546, 630][i]}
                w={[462, 84, 84, 42][i]}
                h={24}
                fill={color}
              />
            ))}
          </Box>
          {["On time", "Pending", "Late", "Missing"].map((name, i) => (
            <Box y={430 + i * 43} key={name} w={672} h={36}>
              <Box
                y={5}
                w={10}
                h={10}
                r={5}
                fill={[c.accent, c.muted, c.warning, c.danger][i]}
              />
              {text(22, 0, name)}
              {text(643, 0, String([22, 4, 4, 2][i]), 16, true)}
            </Box>
          ))}
          {text(708, 327, "Score distribution", 21, true)}
          {["<60", "60–69", "70–79", "80–89", "90–100"].map((range, i) => {
            const h = distribution[i] * 8;
            return (
              <Box key={range} x={745 + i * 126} y={360} w={110} h={230}>
                <Box y={192 - h} w={100} h={h}>
                  <Box
                    w={100}
                    h={h}
                    fill={c.accent}
                    frames={[
                      [4 + i * 0.14, h],
                      [5.25 + i * 0.14, 0],
                      [22, 0],
                      [23, h],
                    ]}
                  />
                </Box>
                {text(22, 203, range + "%", 14, false, c.muted)}
              </Box>
            );
          })}
          <Box
            x={barX}
            y={barTop}
            w={100}
            h={distribution[bar] * 8}
            fill={c.pressed}
            overflow="visible"
            frames={[
              [14.1, 0, 0],
              [14.38, 0],
              [16.7, 0],
              [17, 0, 0],
            ]}
          >
            <Box
              x={-86}
              y={-74}
              w={270}
              h={58}
              r={12}
              fill={c.paper}
              edge={c.border}
              lift
            >
              {text(
                18,
                17,
                "80–89% · " + distribution[bar] + " students",
                20,
                true,
              )}
            </Box>
          </Box>
          {[1, 3].map((i, j) => {
            const [x, y] = points[i];
            const start = j ? 8.15 : 5.55;
            const end = j ? 12.65 : 7;
            return (
              <Box
                key={i}
                x={x}
                y={y}
                w={16}
                h={16}
                overflow="visible"
                frames={[
                  [start, 8, 0, 0.95],
                  [start + 0.24, 0],
                  [end, 0],
                  [end + 0.2, 4, 0, 0.95],
                ]}
              >
                <Box x={-8} y={-8} w={16} h={16} r={8} fill={c.accent} />
                <Box
                  x={20}
                  y={12}
                  w={260}
                  h={90}
                  r={12}
                  fill={c.paper}
                  edge={c.border}
                  lift
                >
                  {text(
                    14,
                    15,
                    "2026-12-" + (10 + i) + " · Quiz " + (i + 1),
                    18,
                    true,
                  )}
                  {text(
                    14,
                    45,
                    "Average · " + scores[i] + "%",
                    20,
                    true,
                    c.primary,
                  )}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}

// Track one cursor across browser chrome and the scrolling chart viewport.
export function DashboardPointer({
  Box,
  Vector,
}: Pick<Parts, "Box" | "Vector">) {
  // Match the cursor to chart coordinates as the viewport scrolls.
  const hover = (time: number, i: number, scroll = chartScroll): Frame => [
    time,
    chartTop - scroll + points[i][1],
    1,
    1,
    points[i][0],
  ];
  const chartPath: Frame[] = [
    [2.35, 155, 1, 1, 193],
    [4.5, 405, 1, 1, 132],
    hover(5.55, 1),
    hover(7, 1),
    hover(8.15, 3),
    hover(10, 3),
    hover(12.4, 3, detailScroll),
    [14.1, chartTop - detailScroll + barTop + 14, 1, 1, barX + 26],
    [16.7, chartTop - detailScroll + barTop + 38, 1, 1, barX + 68],
    [18.4, 508, 1, 1, 903],
    [20.35, 218, 1, 1, 431],
  ];
  return (
    <Box
      w={12}
      h={15}
      frames={[
        [0, 66, 0, 1, 126],
        [0.35, 66, 1, 1, 126],
        [1.08, 9, 1, 1, 27],
        [1.3, 9, 1, 0.85, 27],
        ...chartPath.map(([time, y, , , x = 0]): Frame => [
          time,
          18 + (nav + y) * desktopScale,
          1,
          1,
          (desktopPadding + x) * desktopScale,
        ]),
        [21.73, 9, 1, 1, 27],
        [21.96, 9, 1, 0.85, 27],
        [23, 66, 0, 1, 126],
      ]}
    >
      <Vector xml={pointer} w={12} h={15} />
    </Box>
  );
}
