export const cogni = {
  navy: "#0B1F44",
  blue: "#4F6BFF",
  light: "#A7B7FF",
  neutral: "#F7F8FC",
  text: "#1F2937",
} as const;

// Outlines in the supplied brand board's coordinates. The band crosses in front
// of the lower arc and leaves both counters transparent at every scale.
const crown =
  "M129.4 216.6C131 200 166 201 190 181C205 169 212 155 231 144C270 120 320 137 343 170C351 182 351 184 369 190L329 201C309 161 271 156 246 174C230 185 222 199 222 219Z";
const base =
  "M183 236C198 256 207 278 239 290C278 305 326 284 344 244L319 231C300 269 253 275 229 240Z";
const orbit =
  "M129.4 216.6C141 204 168 216 208 218C253 220 320 203 353 193C367 189 381 190 386 199C391 210 370 217 354 222C302 239 236 246 187 240C152 236 127 228 129.4 216.6Z";
const letters =
  "M524.5 195.5H505.5C495 171 451 174 451 211C451 248 495 252 505.5 227H524.5C519 248 502 260 480 260C452 260 432 239 432 211C432 183 452 162.5 480 162.5C502 162.5 519 175 524.5 195.5Z M531.5 222.5C531.5 201.5 547 185.5 568 185.5C589 185.5 604.5 201.5 604.5 222.5C604.5 244 589 260 568 260C547 260 531.5 244 531.5 222.5Z M549.5 222.5C549.5 250.5 586.7 250.5 586.7 222.5C586.7 194.7 549.5 194.7 549.5 222.5Z M664 187H681.5V253C681.5 276 667 288 645 288C628 288 616 280 613 266.5L629.5 263.3C634 276 664 278 664 255V247C648 269 610.6 257 610.6 222C610.6 186 647 175 664 196Z M628.5 222C628.5 249 664.5 249 664.5 222C664.5 194.5 628.5 194.5 628.5 222Z M692.5 187H710V197C722 177 757 183 757 213V258H739V217C739 195 710 197 710 219V258H692.5Z M767.5 187H785.2V258H767.5Z";
type Tone = "light" | "dark" | "mono" | "white" | "navy";
type Part = "mark" | "wordmark" | "logo";
export function logoSvg(part: Part, tone: Tone) {
  const dark = tone === "dark",
    flat = tone === "white" || tone === "mono";
  const ink =
    dark || tone === "white"
      ? "#FFFFFF"
      : tone === "mono"
        ? "#000000"
        : cogni.navy;
  const colors = dark
    ? ["#BDE3FF", "#E3EEFF", "#89A4FF", "#DEE9FF", "#ABC5FF", "#F7FAFF"]
    : tone === "navy"
      ? [cogni.navy, "#061636", "#112D60", "#4669A0", cogni.navy, "#050F2C"]
      : ["#659FFF", "#0C3272", cogni.blue, "#C1D2FF", "#123679", "#071B43"];
  const [edge, shadow, blue, glint, mid, end] = colors;
  const view =
    part === "mark"
      ? "129 132 259 164"
      : part === "wordmark"
        ? "431 157 357 132"
        : "129 132 659 164";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">
  <defs>
    <radialGradient id="top" gradientUnits="userSpaceOnUse" cx="228" cy="219" r="126" fx="228" fy="219">
      <stop stop-color="${end}"/><stop offset=".25" stop-color="${shadow}"/><stop offset=".72" stop-color="${blue}"/><stop offset="1" stop-color="${glint}"/>
    </radialGradient>
    <linearGradient id="arc" gradientUnits="userSpaceOnUse" x1="226" y1="281" x2="336" y2="243">
      <stop stop-color="${mid}"/><stop offset=".27" stop-color="${shadow}"/><stop offset=".58" stop-color="${mid}"/><stop offset=".92" stop-color="${glint}"/><stop offset="1" stop-color="${glint}" stop-opacity="${tone === "light" ? 0.15 : 1}"/>
    </linearGradient>
    <linearGradient id="band" gradientUnits="userSpaceOnUse" x1="148" y1="235" x2="370" y2="190">
      <stop stop-color="${edge}"/><stop offset=".13" stop-color="${blue}"/><stop offset=".38" stop-color="${mid}"/><stop offset=".78" stop-color="${end}"/><stop offset="1" stop-color="${mid}"/>
    </linearGradient>
    <linearGradient id="left" gradientUnits="userSpaceOnUse" x1="152" y1="200" x2="211" y2="199">
      <stop stop-color="${edge}"/><stop offset="1" stop-color="${edge}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  ${part === "wordmark" ? "" : `<path d="${base}" fill="${flat ? ink : "url(#arc)"}"/><path d="${crown}" fill="${flat ? ink : "url(#top)"}"/><path d="${orbit}" fill="${flat ? ink : "url(#band)"}"/>${flat ? "" : `<path d="${crown} ${orbit}" fill="url(#left)"/>`}`}
  ${part === "mark" ? "" : `<path fill-rule="evenodd" fill="${ink}" d="${letters}"/><circle cx="776.4" cy="168.3" r="10.4" fill="${flat ? ink : dark ? cogni.light : cogni.blue}"/>`}
  </svg>`.replace(/^ +$/gm, "");
}
