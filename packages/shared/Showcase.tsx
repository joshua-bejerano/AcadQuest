import type { DesktopProps } from "./DashboardMotion";
import { MacDesktop } from "./MacDesktop";
import { assessmentCamera, desktopCamera, spring } from "./camera";
import type { ComponentType, ReactNode } from "react";
import { blues, darkColors, type colors } from "./design";
import { mark } from "./brand";
import {
  chassis,
  displayHeight,
  displayRadius,
  shellRadius,
  rail,
  rearFrames,
  statusBar,
} from "./phone";
import * as imac from "./imac";

const shadow = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 32" preserveAspectRatio="none"><defs><radialGradient id="shade"><stop stop-color="${blues.midnight}" stop-opacity=".32"/><stop offset="1" stop-color="${blues.midnight}" stop-opacity="0"/></radialGradient></defs><ellipse cx="150" cy="16" rx="150" ry="16" fill="url(#shade)"/></svg>`;

export const duration = 24;
export const assessmentDuration = 18;
// End on the settled shots, before the original keyframes reset for a loop.
export { showcaseEnd } from "./camera";
// The quiz runs for 18 seconds on the normalized 24-unit timeline.
const seconds = Array.from({ length: assessmentDuration }, (_, i) => 45 - i);
const ticks = seconds.map((_, i): Frame => [
  (i * duration) / assessmentDuration,
  -i * 22,
]);
export const easing = [0.38, 0, 0.32, 1] as const;
// Timeline position, vertical travel, opacity, scale, horizontal travel, roll and yaw.
export type Frame = [
  number,
  number,
  number?,
  number?,
  number?,
  number?,
  number?,
];
export type LayerProps = {
  x?: number;
  y?: number;
  w: number;
  h: number;
  r?: number;
  fill?: string;
  edge?: string;
  lift?: boolean;
  overflow?: "visible" | "hidden";
  device?: boolean;
  hinge?: boolean;
  stepped?: boolean;
  linear?: boolean;
  frames?: Frame[];
  children?: ReactNode;
};
export type CaptionProps = {
  x: number;
  y: number;
  size: number;
  color: string;
  bold?: boolean;
  children: ReactNode;
};
export type SymbolName = "CircleCheck" | "Circle" | "ChevronLeft" | "Clock";
export type SymbolProps = {
  x: number;
  y: number;
  size: number;
  color: string;
  name: SymbolName;
};
export type Parts = {
  DesktopPreview: ComponentType<DesktopProps>;
  Vector: ComponentType<{ xml: string; w: number; h: number }>;
  Box: ComponentType<LayerProps>;
  Label: ComponentType<CaptionProps>;
  Icon: ComponentType<SymbolProps>;
};

// Overscan keeps the moving fabric edges outside the viewport at every aspect ratio.
export function Backdrop({
  Box,
  Vector,
  width,
  height,
  c,
}: Pick<Parts, "Box" | "Vector"> & {
  width: number;
  height: number;
  c: typeof colors;
}) {
  const w = width * 1.24,
    h = height * 1.28;
  const wash = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800" preserveAspectRatio="none">
 <defs>
 <radialGradient id="glow" cx="32%" cy="40%" r="68%"><stop stop-color="${c.canvas}"/><stop offset=".58" stop-color="${c.selected}"/><stop offset="1" stop-color="${c.surface}"/></radialGradient>
 <linearGradient id="edge" x1="0%" y1="10%" x2="98%" y2="95%"><stop stop-color="${c.accent}" stop-opacity=".16"/><stop offset=".53" stop-color="${c.canvas}" stop-opacity=".7"/><stop offset="1" stop-color="${c.accent}" stop-opacity=".08"/></linearGradient>
 </defs>
 <path fill="url(#glow)" d="M0 0H1000V800H0Z"/>
 <path fill="url(#edge)" d="M0 0H1000V260C720 78 602 98 429 265S130 422 0 320Z"/>
 </svg>`;
  const ribbon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800" preserveAspectRatio="none">
 <defs><linearGradient id="fold" x1="12%" y1="12%" x2="64%" y2="97%">
 <stop stop-color="${c.accent}" stop-opacity=".22"/><stop offset=".5" stop-color="${c.selected}" stop-opacity=".42"/><stop offset="1" stop-color="${c.canvas}" stop-opacity=".52"/></linearGradient></defs>
 <path fill="url(#fold)" d="M0 580C320 337 431 786 710 414Q852 205 1000 245V800H0Z"/>
 <path fill="url(#fold)" d="M0 295C252 336 200 688 540 620S828 470 1000 620V800H0Z"/>
 </svg>`;
  return (
    <Box w={width} h={height} fill={c.surface}>
      <Box
        x={-width * 0.12}
        y={-height * 0.14}
        w={w}
        h={h}
        frames={[
          [0, 0],
          [11, -height * 0.06, 1, 1.06, width * 0.06],
          [24, 0],
        ]}
      >
        <Vector w={w} h={h} xml={wash} />
      </Box>
      <Box
        x={-width * 0.12}
        y={-height * 0.14}
        w={w}
        h={h}
        frames={[
          [0, 0],
          [8, height * 0.04, 0.8, 1.03, -width * 0.04],
          [16, -height * 0.06, 0.94, 1.04, width * 0.02],
          [24, 0],
        ]}
      >
        <Vector w={w} h={h} xml={ribbon} />
      </Box>
    </Box>
  );
}

export function createShowcase({
  Box,
  Label,
  Icon,
  Vector,
  DesktopPreview,
}: Parts) {
  return function Showcase({
    c,
    portrait,
    width,
    height,
    mode,
    formLeft,
  }: {
    c: typeof colors;
    portrait: boolean;
    formLeft?: number;
    width: number;
    height: number;
    mode: "hero" | "login" | "assessment";
  }) {
    const now = new Date();
    if (mode !== "assessment")
      return (
        <Box w={width} h={height} overflow="visible">
          <Box
            x={-imac.bodyWidth / 2}
            y={-imac.totalHeight / 2}
            w={imac.bodyWidth}
            h={imac.totalHeight}
            overflow="visible"
            linear
            frames={desktopCamera(
              portrait ? width : formLeft || width * 0.64,
              height,
              portrait,
            )}
          >
            <Box {...imac.standBounds}>
              <Vector
                xml={imac.stand}
                w={imac.standBounds.w}
                h={imac.standBounds.h}
              />
            </Box>
            <Box
              hinge
              lift
              r={14}
              overflow="hidden"
              w={imac.bodyWidth}
              h={imac.bodyHeight}
              frames={[
                [0, 0, 1, 1, 0, 2.5],
                [13, 0, 1, 1, 0, 1],
                [21.5, 0, 1, 1, 0, 1],
                [24, 0, 1, 1, 0, 2.5],
              ]}
            >
              <Vector xml={imac.face} w={imac.bodyWidth} h={imac.bodyHeight} />
              <Box
                x={imac.bezel}
                y={imac.bezel}
                w={imac.screenWidth}
                h={imac.screenHeight}
                fill={c.canvas}
              >
                <MacDesktop
                  {...{ Box, Label, Vector, DesktopPreview, c, now }}
                />
              </Box>
            </Box>
          </Box>
        </Box>
      );
    const time =
      (now.getHours() % 12 || 12) +
      ":" +
      String(now.getMinutes()).padStart(2, "0");
    const text = (
      x: number,
      y: number,
      value: string,
      size = 16,
      bold = false,
      color = c.ink,
    ) => <Label {...{ x, y, size, color, bold }}>{value}</Label>;
    const icon = (
      x: number,
      y: number,
      name: SymbolName,
      size = 22,
      color = c.primary,
    ) => <Icon {...{ x, y, name, size, color }} />;
    const page = (value: string) => (
      <>
        {icon(16, 54, "ChevronLeft", 23, c.ink)}
        {text(54, 52, value, 21, true)}
        <Box x={300} y={51} w={28} h={28}>
          <Vector
            xml={c.canvas === darkColors.canvas ? mark.dark : mark.light}
            w={28}
            h={28}
          />
        </Box>
        <Box y={94} w={346} h={1} fill={c.line} />
      </>
    );
    const tap = (x: number, y: number, time: number) => (
      <Box
        x={x - 19}
        y={y - 19}
        w={38}
        h={38}
        r={19}
        fill={c.accent}
        frames={[
          [time - 0.32, 0, 0, 1.35],
          [time, 0, 0.36, 0.82],
          [time + 0.54, 0, 0, 1.8],
        ]}
      />
    );
    const next: Frame[] = [
      [12, 12, 0, 0.99, 12],
      [12.58, 0],
      [19.65, 0],
      [20.23, 10, 0, 0.99, 12],
    ];
    const quiz = () => (
      <>
        {page("Number patterns")}
        <Box x={235} y={117} w={91} h={34} r={17} fill={c.selected}>
          {icon(12, 9, "Clock", 16, c.pressed)}
          <Box x={36} y={7} w={51} h={20}>
            <Box w={51} h={22 * seconds.length} frames={ticks} stepped>
              {seconds.map((sec, i) => (
                <Label
                  key={sec}
                  x={0}
                  y={22 * i}
                  size={16}
                  color={c.pressed}
                  bold
                >
                  4:{sec}
                </Label>
              ))}
            </Box>
          </Box>
        </Box>
        <Box x={20} y={171} w={306} h={5} fill={c.line}>
          <Box
            w={306}
            h={5}
            fill={c.accent}
            frames={[
              [12, 0, 1, 1, -122],
              [12.8, 0, 1, 1, -61],
              [19.65, 0, 1, 1, -61],
              [20.45, 0, 1, 1, -122],
            ]}
          />
        </Box>
        {[false, true].map((fourth) => (
          <Box
            key={String(fourth)}
            y={104}
            w={346}
            h={534}
            frames={
              fourth
                ? next
                : [
                    [11.89, 0],
                    [12.35, -6, 0, 0.99, -12],
                    [19.87, -6, 0, 0.99, -12],
                    [20.32, 0],
                  ]
            }
          >
            {text(
              20,
              20,
              fourth ? "Question 4 of 5" : "Question 3 of 5",
              16,
              true,
            )}
            {text(20, 106, "What comes next?", 21, true)}
            {text(
              20,
              135,
              fourth ? "3, 6, 9, 12, …" : "2, 4, 8, 16, …",
              21,
              true,
            )}
            {fourth ? (
              text(20, 176, "3 answers saved", 14, false, c.muted)
            ) : (
              <>
                <Box
                  x={20}
                  y={176}
                  w={200}
                  h={20}
                  frames={[
                    [6.2, 0],
                    [6.34, 0, 0],
                    [22.55, 0, 0],
                    [22.88, 0],
                  ]}
                >
                  {text(0, 0, "2 answers saved", 14, false, c.muted)}
                </Box>
                <Box
                  x={20}
                  y={176}
                  w={200}
                  h={20}
                  frames={[
                    [6.3, 0, 0],
                    [6.42, 0],
                    [6.99, 0],
                    [7.12, 0, 0],
                  ]}
                >
                  {text(0, 0, "Saving…", 14, false, c.muted)}
                </Box>
                <Box
                  x={20}
                  y={176}
                  w={200}
                  h={20}
                  frames={[
                    [7.07, 6, 0],
                    [7.38, 0],
                    [22.36, 0],
                    [22.61, 0, 0],
                  ]}
                >
                  {text(0, 0, "3 answers saved", 14, false, c.muted)}
                </Box>
              </>
            )}
            {(fourth ? ["14", "15", "16", "18"] : ["18", "24", "32", "64"]).map(
              (choice, i) => {
                const select = !fourth && i === 2;
                return (
                  <Box
                    key={choice}
                    x={20}
                    y={214 + i * 70}
                    w={306}
                    h={58}
                    r={14}
                    edge={c.line}
                    frames={
                      select
                        ? [[6.05, 0], ...spring(6.27, 0.982, 1, 0.16)]
                        : fourth
                          ? [
                              [12 + i * 0.09, 6, 0, 0.99],
                              [12.54 + i * 0.09, 0],
                            ]
                          : undefined
                    }
                  >
                    {icon(16, 17, "Circle", 24, c.muted)}
                    {select && (
                      <Box
                        w={306}
                        h={58}
                        r={14}
                        fill={c.selected}
                        edge={c.accent}
                        frames={[
                          [6.27, 0, 0],
                          [6.53, 0],
                          [22.36, 0],
                          [22.78, 0, 0],
                        ]}
                      >
                        {icon(16, 17, "CircleCheck", 24, c.pressed)}
                      </Box>
                    )}
                    {text(52, 19, "ABCD"[i] + ".  " + choice, 16, true)}
                    {select && tap(128, 29, 6.27)}
                  </Box>
                );
              },
            )}
          </Box>
        ))}
        {["Previous", "Next"].map((label, i) => {
          const press = i ? 11.88 : 19.56;
          return (
            <Box
              key={label}
              x={20 + i * 159}
              y={653}
              w={147}
              h={46}
              r={12}
              edge={i ? undefined : c.border}
              fill={i ? c.primary : undefined}
              frames={[
                [press - 0.2, 0],
                [press, 0, 0.78, 0.95],
                [press + 0.31, 0],
              ]}
            >
              {text(i ? 55 : 39, 13, label, 16, true, i ? c.onPrimary : c.ink)}
              {tap(76, 24, press)}
            </Box>
          );
        })}
      </>
    );
    const phone = assessmentCamera(width, height);
    const shadowScale = phone[0][3] ?? 1;
    // Project the rail about the same origin as the glass, even in a close-up.
    const device = {
      x: -196,
      y: -390,
      w: 392,
      h: 780,
      r: shellRadius,
      device: true,
      linear: true,
    };
    return (
      <Box w={width} h={height} overflow="visible">
        <Box
          x={-shadowScale * 196}
          y={height / 2 + shadowScale * 385}
          w={shadowScale * 392}
          h={shadowScale * 32}
          linear
          frames={phone.map(([time, y, , , x]) => [
            time,
            0,
            0.74 + (y - height / 2) * 0.02,
            1 + (y - height / 2) * 0.01,
            x,
          ])}
        >
          <Vector xml={shadow} w={shadowScale * 392} h={shadowScale * 32} />
        </Box>
        <Box {...device} frames={rearFrames(phone)} overflow="visible">
          {/* Shadow the metal shell, excluding the space around the side keys. */}
          <Box x={11} y={4} w={370} h={772} r={shellRadius} lift />
          <Vector xml={rail} w={392} h={780} />
        </Box>
        <Box {...device} frames={phone}>
          <Vector xml={chassis} w={392} h={780} />
          <Box
            x={23}
            y={(780 - displayHeight) / 2}
            w={346}
            h={displayHeight}
            r={displayRadius}
            fill={c.canvas}
          >
            {quiz()}
            <Box w={346} h={40} fill={c.canvas}>
              <Vector xml={statusBar(c.ink)} w={346} h={40} />
              {text(37, 13, time, 14, true)}
            </Box>
            <Box
              x={114}
              y={displayHeight - 13}
              w={118}
              h={4}
              r={2}
              fill={c.ink}
            />
          </Box>
        </Box>
      </Box>
    );
  };
}
