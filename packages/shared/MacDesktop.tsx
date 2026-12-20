import { DashboardMotion, DashboardPointer } from "./DashboardMotion";
import { spring } from "./camera";
import { logoPath, screenWidth, screenHeight } from "./imac";
import { blues, darkColors, type colors } from "./design";
import { mark } from "./brand";
import type { Parts } from "./Showcase";

// The desktop uses physical screen coordinates. Only the browser's content
// is laid out at the dashboard breakpoint, by the platform's DesktopPreview.
const wallpaper = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 408">
<defs>
  <linearGradient id="sky" x2="70%" y2="100%">
    <stop stop-color="${blues.midnight}"/><stop offset=".44" stop-color="${blues.ocean}"/>
    <stop offset=".74" stop-color="${blues.sky}"/><stop offset="1" stop-color="${blues.ice}"/>
  </linearGradient>
  <linearGradient id="wave" x1="0%" y1="95%" x2="40%" y2="0%">
    <stop stop-color="${blues.midnight}"/><stop offset=".42" stop-color="${blues.ocean}"/>
    <stop offset=".85" stop-color="${blues.sky}"/><stop offset="1" stop-color="${blues.ice}"/>
  </linearGradient>
  <linearGradient id="fold" x2="0%" y2="100%">
    <stop stop-color="${blues.sky}"/><stop offset=".4" stop-color="${blues.azure}"/>
    <stop offset="1" stop-color="${blues.prussian}"/>
  </linearGradient>
</defs>
<path fill="url(#sky)" d="M0 0h720v408H0Z"/>
<path fill="url(#fold)" d="M0 104C135 13 199 310 440 179S673 153 720 172V408H0Z"/>
<path fill="url(#wave)" d="M0 135C150 364 514 467 720 191V408H0Z"/>
<path fill="url(#wave)" d="M0 212C203 431 497 237 720 318V408H0Z"/>
<path fill="${blues.midnight}" opacity=".57" d="M0 302Q93 359 235 334T720 397V408H0Z"/>
</svg>`;

const menuLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="333 430 30 36"><path d="${logoPath}" fill="white"/></svg>`;
const systemIcons = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 9">
<g fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round">
<path d="M1 3q4-4 8 0M2.5 4.7q2.5-2.5 5 0M4.2 6.4q.8-.8 1.6 0"/>
<circle cx="20" cy="3.7" r="2.6"/><path d="m22 6 2 2"/>
<rect x="33" y="1" width="8" height="2.5" rx="1.25"/><rect x="33" y="5.5" width="8" height="2.5" rx="1.25"/>
<path d="M34.5 2.3h.6M39 6.8h.6"/></g></svg>`;

const dockIcons = [
  [
    "#50aeff",
    '<path fill="#d5f2ff" d="M10 0h8v18H9l-1-7H6Z"/><path d="M4 6v2m9-2v2M4 12q5 4 10 0" stroke="#173158" fill="none"/>',
  ],
  [
    "#f7fbff",
    '<circle cx="9" cy="9" r="8" fill="#168bf0"/><path d="M3 15 8 8l7-5-5 7Z"/><path fill="#ef3741" d="M8 8l7-5-5 7Z"/>',
  ],
  ["#42db69", '<path d="M4 15l1-3a7 5.5 0 1 1 3 1Z"/>'],
  [
    "#2b96ed",
    '<rect x="2" y="4" width="14" height="10" rx="2"/><path d="M2 5l7 5 7-5" stroke="#2b96ed" fill="none"/>',
  ],
  [
    "#fff",
    '<path fill="#ff594a" d="M0 0h18v5H0Z"/><path stroke="#29292f" stroke-width="1.5" fill="none" d="M4 9q0-3 3-2t-1 4l-2 3h5"/><ellipse stroke="#29292f" stroke-width="1.5" cx="12.5" cy="10.5" rx="2" ry="3.7"/>',
  ],
  [
    "#ffbd39",
    '<path d="M0 5h18v13H0Z"/><path d="M3 8h12M3 11h12M3 14h9" stroke="#ccc"/>',
  ],
  [
    "#ef4260",
    '<path d="M6 5l8-2v9a2.4 2.1 0 1 1-1-2V6L7 7v6a2.4 2.1 0 1 1-1-2Z"/>',
  ],
  [
    "#399eff",
    '<path d="M4 14 11 3M7 3l7 11M2 11h14" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round"/>',
  ],
  [
    "#c7c7ce",
    '<circle cx="9" cy="9" r="6.5" fill="#464652"/><circle cx="9" cy="9" r="4.2" fill="none" stroke="#d0d0da" stroke-width="2" stroke-dasharray="1 1"/>',
  ],
  [
    "#68caff",
    '<path fill="#b9edff" d="M0 3h6l2 2h10v11H0Z"/><path fill="#3aa8ee" d="M0 7h18v10H0Z"/>',
  ],
  [
    "#eeeef3",
    '<path d="M4 4h10L13 15H5Z" fill="#bbbcc4"/><path stroke="#777782" d="M3 4h12M7 2h4M7 6v7m4-7v7"/>',
  ],
];
const dock = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 249 27">
<defs><clipPath id="tile"><rect width="18" height="18" rx="4.5"/></clipPath></defs>
<defs><linearGradient id="frost" x2="0%" y2="100%"><stop stop-color="#fafaff" stop-opacity=".56"/><stop offset="1" stop-color="#dddafa" stop-opacity=".26"/></linearGradient></defs>
<rect x=".5" y=".5" width="248" height="26" rx="8" fill="url(#frost)" stroke="white" stroke-opacity=".55"/>
${dockIcons.map(([color, art], i) => `<g fill="white" transform="translate(${6 + i * 21.5 + (i >= 9 ? 7 : 0)} 3)" clip-path="url(#tile)"><rect width="18" height="18" rx="4.5" fill="${color}"/>${art}</g>`).join("")}
<path stroke="#ffffff" stroke-opacity=".6" d="M201 4v18"/>
<circle cx="15" cy="24" r="1.1"/><circle cx="36.5" cy="24" r="1.1"/></svg>`;

const toolbar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 18">
<circle cx="9" cy="9" r="3" fill="#ff6058"/><circle cx="18" cy="9" r="3" fill="#ffbd44"/><circle cx="27" cy="9" r="3" fill="#28c840"/>
<g fill="none" stroke="#8c8c94" stroke-linecap="round" stroke-linejoin="round">
<rect x="41" y="5.5" width="10" height="7" rx="1.5"/><path d="M44 6v6M67 6l-3 3 3 3m9-6 3 3-3 3M594 9v4h8V9m-4 1V4m-2 2 2-2 2 2m11 3h7m-3.5-3.5v7"/>
<rect x="625" y="6" width="8" height="7" rx="1"/><path d="M627 4h8v7"/></g></svg>`;

export function MacDesktop({
  Box,
  Label,
  Vector,
  DesktopPreview,
  c,
  now,
}: Pick<Parts, "Box" | "Label" | "Vector" | "DesktopPreview"> & {
  c: typeof colors;
  now: Date;
}) {
  const clock = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const date = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  // Keep the top edge below the menu as the Dock retracts.
  const browser = (time: number, from: number, to: number) =>
    spring(time, from, to).map((frame) => {
      frame[1] = (frame[3]! - 0.79) * 150;
      return frame;
    });
  return (
    <>
      <Box
        x={-40}
        y={-24}
        w={720}
        h={408}
        frames={[
          [0, 0, 1, 1, -12],
          [8, 6, 1, 1.04, 14],
          [16, -5, 1, 1.03, 22],
          [24, 0, 1, 1, -12],
        ]}
      >
        <Vector xml={wallpaper} w={720} h={408} />
      </Box>
      <Box w={screenWidth} h={12} fill="rgba(16,12,46,0.38)">
        <Box x={7} y={1.5} w={8} h={9}>
          <Vector xml={menuLogo} w={8} h={9} />
        </Box>
        <Label x={22} y={2} size={7} bold color="white">
          Safari
        </Label>
        <Label x={52} y={2} size={7} color="white">
          File　 Edit　 View　 History　 Bookmarks　 Develop　 Window　 Help
        </Label>
        <Box x={506} y={1.5} w={44} h={9}>
          <Vector xml={systemIcons} w={44} h={9} />
        </Box>
        <Label x={555} y={2} size={7} color="white">
          {date + "  " + clock}
        </Label>
      </Box>
      <Box
        x={195.5}
        y={328}
        w={249}
        h={27}
        frames={[
          [1.1, 0],
          [1.65, 36, 0.6, 0.94],
          [21.9, 36, 0.6, 0.94],
          [22.5, -1],
          [22.85, 0],
        ]}
      >
        <Vector xml={dock} w={249} h={27} />
      </Box>
      <Box
        y={-19}
        w={screenWidth}
        h={screenHeight + 18}
        r={7}
        fill={c.paper}
        lift
        overflow="hidden"
        frames={[
          [0, 0, 1, 0.79],
          ...browser(1.24, 0.79, 0.87),
          ...browser(21.9, 0.87, 0.79),
        ]}
      >
        <Box w={screenWidth} h={18} fill={c.field}>
          <Vector xml={toolbar} w={640} h={18} />
          <Box x={184} y={3} w={272} h={12} r={4} fill={c.paper}>
            <Box x={252} y={1.5} w={10} h={9}>
              <Vector
                w={10}
                h={9}
                xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 9"><path fill="none" stroke="${c.muted}" stroke-linecap="round" d="M8 3a3.3 3.3 0 1 0 0 3M8 1v2H6"/></svg>`}
              />
            </Box>
            <Box x={106} y={2} w={8} h={8}>
              <Vector
                xml={c.canvas === darkColors.canvas ? mark.dark : mark.light}
                w={8}
                h={8}
              />
            </Box>
            <Label x={117} y={2} size={7} color={c.ink}>
              AcadQuest
            </Label>
          </Box>
          <Box
            x={22}
            y={4}
            w={10}
            h={10}
            r={5}
            fill="#28c840"
            frames={[
              [0, 0, 0, 0.6],
              [1, 0, 0, 0.6],
              [1.16, 0, 0.95],
              [1.24, 0, 1, 0.55],
              [1.56, 0, 0, 1.25],
              [21.65, 0, 0, 0.6],
              [21.82, 0, 0.95],
              [21.9, 0, 1, 0.55],
              [22.2, 0, 0, 1.25],
            ]}
          />
        </Box>
        <Box y={18} w={screenWidth} h={screenHeight}>
          <DesktopPreview
            scroll={(content) => (
              <DashboardMotion {...{ Box, Label, Vector, c }}>
                {content}
              </DashboardMotion>
            )}
          />
        </Box>
        <DashboardPointer Box={Box} Vector={Vector} />
      </Box>
    </>
  );
}
