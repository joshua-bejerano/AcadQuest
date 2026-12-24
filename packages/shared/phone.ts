import type { Frame } from "./Showcase";

// iPhone Air, Space Black. The 346-unit screen represents the 1260 px
// display at 460 ppi. Model dimensions below are in millimetres.
const unit = (346 * 460) / (1260 * 25.4);
const width = 74.7 * unit;
const height = 156.2 * unit;
export const shellRadius = 61;
export const displayRadius = shellRadius - (width - 346) / 2;
const depth = 5.64 * unit;
export const displayHeight = (346 * 2736) / 1260;
export const phonePitch = 2;
export const perspective = 1800;
const radians = Math.PI / 180;

// Project the rear plane separately so the exposed titanium rail changes
// width as the screen turns. Only keyframes are computed in JS.
export function rearFrames(frames: Frame[]): Frame[] {
  return frames.map(
    ([time, y, opacity, scale = 1, x = 0, roll = 0, turn = 0]) => {
      const yaw = turn * radians;
      const pitch = phonePitch * radians;
      const angle = roll * radians;
      const z = depth * scale;
      const dx = -z * Math.sin(yaw) * Math.cos(pitch);
      const dy = z * Math.sin(pitch);
      const k =
        perspective / (perspective + z * Math.cos(yaw) * Math.cos(pitch));
      return [
        time,
        y + (dx * Math.sin(angle) + dy * Math.cos(angle)) * k,
        opacity,
        scale * k,
        x + (dx * Math.cos(angle) - dy * Math.sin(angle)) * k,
        roll,
        turn,
      ];
    },
  );
}

const gradient = (id: string, stops: string, horizontal = false) =>
  `<linearGradient id="${id}" x2="${horizontal ? "100%" : 0}" y2="${horizontal ? 0 : "100%"}">${stops
    .split(" ")
    .map((stop) => {
      const [offset, color] = stop.split(":");
      return `<stop offset="${offset}%" stop-color="#${color}"/>`;
    })
    .join("")}</linearGradient>`;

const shell = (inset: number, fill: string) =>
  `<rect x="${196 - width / 2 + inset}" y="${390 - height / 2 + inset}"
    width="${width - 2 * inset}" height="${height - 2 * inset}"
    rx="${shellRadius - inset}" fill="${fill}"/>`;

const button = gradient(
  "key",
  "0:060609 17:777880 38:39393f 75:141417 100:050506",
  true,
);
export const rail = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 392 780">
  <defs>${button}
    ${gradient("titanium", "0:101014 3:36363e 5:93949e 7:44444b 12:151518 26:242428 50:484950 67:1b1c21 92:101114 96:686970 100:09090c")}
  </defs>
  ${shell(0, "#09090b")}
  ${shell(0.85, "url(#titanium)")}
  <path d="M366 85h14m-14 596h14" stroke="#09090b" stroke-width="5"/>
  <rect x="378" y="211" width="7" height="88" rx="4" fill="url(#key)" stroke="#08080a"/>
  <rect x="378" y="543" width="6" height="80" rx="3" fill="#151519" stroke="#595a60"/>
</svg>`;

export const chassis = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 392 780">
  <defs>${button}
    ${gradient("rim", "0:111114 3:57585d 5:ababb0 9:25252b 28:141417 43:505155 59:212226 85:09090a 95:404047 98:89898d 100:1a1b20")}
  </defs>
  ${[139, 201, 270]
    .map(
      (y, i) =>
        `<rect x="6" y="${y}" width="8" height="${i ? 54 : 29}" rx="3" fill="url(#key)" stroke="#0d0d0f"/>`,
    )
    .join("")}
  ${shell(0, "#09090b")}
  ${shell(0.8, "url(#rim)")}
  ${shell(3.1, "#040405")}
  ${shell(4, "#141417")}
  ${shell(4.6, "#010102")}
  <rect x="164" y="9" width="64" height="2" rx="1" fill="#242429"/>
</svg>`;

export function statusBar(ink: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 346 40">
    <rect x="124" y="9" width="98" height="26" rx="14" fill="#030305"/>
    <circle cx="209" cy="22" r="7" fill="#14151b"/>
    <circle cx="209" cy="22" r="4.5" fill="#080923"/>
    <circle cx="209" cy="20" r="1.6" fill="#374477"/>
    <g fill="${ink}">
      <path d="M251 27v-4h3v4zm4 0v-6h3v6zm4 0v-8h3v8zm4 0V16h3v11z"/>
      <path d="M270 19q8-7 16 0l-2 2q-6-5-12 0zm3 3q5-4 10 0l-2 2q-3-2-6 0zm3 3q2-2 4 0l-2 2z"/>
      <rect x="290" y="16" width="21" height="11" rx="3" fill="none" stroke="${ink}"/>
      <rect x="292" y="18" width="17" height="7" rx="1.5"/>
      <path d="M313 19q4 2 0 5z"/>
    </g>
  </svg>`;
}
