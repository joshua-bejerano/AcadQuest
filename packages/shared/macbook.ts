// 14-inch MacBook Pro with M5 chip, Space Black finish.
// Accurate to 2025 Apple specifications at two scene units per millimetre.
// Display: 14.2" Liquid Retina XDR, 3024×1964 native resolution, 254 ppi.
// Dimensions: 31.26 cm × 22.12 cm × 1.55 cm (W×D×H), 1.55 kg.
// Keyboard: Backlit Magic Keyboard with 78 (ANSI) keys, 12 full-height function keys, Touch ID.
// Ports: 3× Thunderbolt 4 (USB-C), HDMI, SDXC, MagSafe 3, 3.5 mm headphone jack.
// Camera: 12 MP Center Stage in display notch.

export const model = "MacBook Pro 14 (M5, Space Black)";
export const displayResolution = "3024x1964";
export const displayDiagonal = "14.2\"";
export const finish = "Space Black";

export const screenWidth = 604;
export const screenHeight = (screenWidth * 1964) / 3024; // 392.8

// Lid: 626×430 units (313 mm × 215 mm). Thin 8-unit (4 mm) side bezels,
// 11-unit (5.5 mm) top bezel with camera housing, 26-unit (13 mm) bottom chin.
export const lid = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 626 430">
<defs>
  <linearGradient id="rim" x2="1" y2=".12">
    <stop stop-color="#17181b"/><stop offset=".09" stop-color="#56575c"/>
    <stop offset=".33" stop-color="#292a2e"/><stop offset=".74" stop-color="#45464b"/>
    <stop offset="1" stop-color="#151619"/>
  </linearGradient>
  <linearGradient id="glass" x2="1" y2=".9">
    <stop stop-color="#17181b"/><stop offset=".55" stop-color="#08090b"/>
    <stop offset="1" stop-color="#131417"/>
  </linearGradient>
  <radialGradient id="logoGlow" cx="50%" cy="22%" r="35%">
    <stop stop-color="#3a3b3f" stop-opacity="0"/>
    <stop offset=".6" stop-color="#56575c" stop-opacity=".25"/>
    <stop offset="1" stop-color="#2a2b2f" stop-opacity="0"/>
  </radialGradient>
</defs>
<!-- Outer rim -->
<rect x="1" y="1" width="624" height="428" rx="17" fill="url(#rim)" stroke="#101114"/>
<!-- Glass panel -->
<rect x="3" y="3" width="620" height="424" rx="15" fill="url(#glass)" stroke="#08090b"/>
<!-- Subtle Apple logo ghost on lid (centered, 48 units wide) -->
<g transform="translate(313, 55) scale(0.48)">
  <path d="M100 100 C80 100 60 80 60 60 C60 40 80 20 100 20 C120 20 140 40 140 60 C140 80 120 100 100 100 Z M100 0 C55 0 20 35 20 80 C20 125 55 160 100 160 C145 160 180 125 180 80 C180 35 145 0 100 0 Z" fill="url(#logoGlow)"/>
  <path d="M100 20 C140 20 172 52 172 92 C172 132 140 164 100 164 C60 164 28 132 28 92 C28 52 60 20 100 20 Z" fill="none" stroke="#4a4b50" stroke-width="2.5"/>
  <path d="M100 40 C125 40 145 60 145 85 C145 110 125 130 100 130 C75 130 55 110 55 85 C55 60 75 40 100 40 Z" fill="#3a3b3f" opacity="0.6"/>
  <ellipse cx="100" cy="85" rx="18" ry="14" fill="#2a2b2f"/>
  <path d="M100 70 C110 70 118 78 118 88 C118 98 110 106 100 106 C90 106 82 98 82 88 C82 78 90 70 100 70 Z" fill="#3a3b3f" opacity="0.8"/>
</g>
<!-- Bottom chin with speaker vents (not visible when closed) -->
<path d="M6 414 H620 V423 H6Z" fill="#101114"/>
<rect x="64" y="420" width="498" height="9" rx="3" fill="#08090b"/>
</svg>`;

// Camera: 12 MP Center Stage in notch (84×14 units at 2 units/mm = 42×7 mm)
export const camera = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 14">
<path d="M0 0H84Q80 0 80 4V8Q80 14 74 14H10Q4 14 4 8V4Q4 0 0 0" fill="#09090b"/>
<circle cx="42" cy="6" r="4" fill="#15151a" stroke="#040406"/>
<circle cx="42" cy="6" r="2.6" fill="#182537"/>
<circle cx="41.3" cy="5" r=".9" fill="#57708b"/>
</svg>`;

// Deck: 700×92 units (350 mm × 46 mm). Includes keyboard, Touch ID sensor,
// speaker grilles, and port indicators on sides.
const point = (x: number, z: number) => {
  const scale = 4400 / (4400 - z);
  return (
    (350 + x * scale).toFixed(2) + "," + (5 + z * 0.104 * scale).toFixed(2)
  );
};
function face(x: number, z: number, width: number, depth: number) {
  return [
    point(x, z),
    point(x + width, z),
    point(x + width, z + depth),
    point(x, z + depth),
  ].join(" ");
}

// ANSI 78-key layout with accurate key widths (in 1/14.5 units of full row)
// Row 0: Function row (Esc, F1–F12, Delete)
// Row 1: Number row (`, 1–0, -, =, Backspace)
// Row 2: QWERTY row (Tab, Q–P, [, ], \)
// Row 3: Home row (Caps, A–L, ;, ', Return)
// Row 4: Bottom row (Shift, Z–M, ,, ., /, Shift)
// Row 5: Space row (Fn, Ctrl, Opt, Cmd, Space, Cmd, Opt, Ctrl)

const keyRows = [
  // Function row
  [
    { w: 1, label: "esc" },
    ...Array.from({ length: 12 }, (_, i) => ({ w: 1, label: "f" + (i + 1) })),
    { w: 1.5, label: "del" },
  ],
  // Number row
  [
    { w: 1, label: "`" },
    ...Array.from({ length: 10 }, (_, i) => ({ w: 1, label: String((i + 1) % 10) })),
    { w: 1, label: "-" },
    { w: 1, label: "=" },
    { w: 1.5, label: "⌫" },
  ],
  // QWERTY row
  [
    { w: 1.5, label: "tab" },
    ...("qwertyuiop[]\\".split("").map((l) => ({ w: 1, label: l }))),
  ],
  // Home row
  [
    { w: 1.75, label: "⇪" },
    ...("asdfghjkl;'".split("").map((l) => ({ w: 1, label: l }))),
    { w: 1.75, label: "⏎" },
  ],
  // Bottom row (with up arrow)
  [
    { w: 2.25, label: "⇧" },
    ...("zxcvbnm,./".split("").map((l) => ({ w: 1, label: l }))),
    { w: 1, label: "↑" },
    { w: 1.25, label: "⇧" },
  ],
  // Space row (with arrow cluster)
  [
    { w: 1.25, label: "fn" },
    { w: 1.25, label: "ctrl" },
    { w: 1.25, label: "opt" },
    { w: 1.5, label: "⌘" },
    { w: 3.75, label: "" },
    { w: 1.5, label: "⌘" },
    { w: 1.25, label: "opt" },
    { w: 1, label: "←" },
    { w: 1, label: "↓" },
    { w: 1, label: "→" },
  ],
].map((row) => {
  const total = row.reduce((sum, k) => sum + k.w, 0);
  const factor = 14.5 / total;
  return row.map((k) => ({ ...k, w: k.w * factor }));
});

const keys = keyRows
  .map((row, rowIndex) => {
    let x = -278;
    return row
      .map((key) => {
        const width = (key.w * 550) / 14.5;
        const keyPath = face(x + 2, 25 + rowIndex * 37, width - 4, 30);
        x += width;
        return "M" + keyPath + "Z";
      })
      .join("");
  })
  .join("");

// Key legends (tiny labels) for close-up realism
const keyLabels = keyRows
  .map((row, rowIndex) => {
    let x = -278;
    return row
      .map((key) => {
        const width = (key.w * 550) / 14.5;
        const cx = (350 + (x + width / 2) * (4400 / (4400 - (25 + rowIndex * 37)))).toFixed(2);
        const cy = (5 + (25 + rowIndex * 37 + 15) * 0.104 * (4400 / (4400 - (25 + rowIndex * 37)))).toFixed(2);
        x += width;
        if (!key.label) return "";
        return `<text x="${cx}" y="${cy}" font-size="7" fill="#7a7b80" text-anchor="middle" font-family="system-ui, sans-serif">${key.label}</text>`;
      })
      .join("");
  })
  .join("");

export const deck = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 92">
<defs>
  <linearGradient id="metal" x2="1" y2=".08">
    <stop stop-color="#222327"/><stop offset=".22" stop-color="#45464b"/>
    <stop offset=".6" stop-color="#2b2c30"/><stop offset="1" stop-color="#505156"/>
  </linearGradient>
  <linearGradient id="lip" x2="0" y2="1">
    <stop stop-color="#5a5b60"/><stop offset=".15" stop-color="#35363a"/>
    <stop offset=".74" stop-color="#202125"/><stop offset="1" stop-color="#111215"/>
  </linearGradient>
  <radialGradient id="shade">
    <stop stop-color="#08080d" stop-opacity=".45"/>
    <stop offset="1" stop-color="#08080d" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="speaker" x2="0" y2="1">
    <stop stop-color="#0a0a0d"/><stop offset=".5" stop-color="#1a1a1f"/>
    <stop offset="1" stop-color="#08080b"/>
  </linearGradient>
</defs>
<!-- Ground shadow -->
<ellipse cx="350" cy="75" rx="350" ry="16" fill="url(#shade)"/>
<!-- Left/right side structural ribs -->
<path d="M45 69H120V74H45Z M580 69H655V74H580Z" fill="#090a0c"/>
<!-- Main deck plane -->
<polygon points="${face(-313, 0, 626, 442)}" fill="url(#metal)" stroke="#151619" stroke-width=".7"/>
<!-- Front lip -->
<polygon points="${face(-246, 0, 492, 14)}" fill="#111116"/>
<!-- Palm rest area -->
<polygon points="${face(-278, 18, 556, 228)}" fill="#25262a"/>
<!-- Keyboard keys -->
<path d="${keys}" fill="#090a0c" stroke="#414247" stroke-width=".55" stroke-linejoin="round"/>
<!-- Touch ID sensor (top right, above Delete key) -->
<circle cx="${(350 + (278 - 15) * (4400 / (4400 - 25))).toFixed(2)}" cy="${(5 + (25 + 15) * 0.104 * (4400 / (4400 - 25))).toFixed(2)}" r="5" fill="#15161a" stroke="#36373c" stroke-width="0.5"/>
<circle cx="${(350 + (278 - 15) * (4400 / (4400 - 25))).toFixed(2)}" cy="${(5 + (25 + 15) * 0.104 * (4400 / (4400 - 25))).toFixed(2)}" r="2.5" fill="#2a2b2f"/>
<!-- Speaker grilles (left and right of keyboard, above function row) -->
<path d="M${face(-278, 20, 180, 5)}Z" fill="url(#speaker)" stroke="#151619" stroke-width="0.4"/>
<path d="M${face(98, 20, 180, 5)}Z" fill="url(#speaker)" stroke="#151619" stroke-width="0.4"/>
<!-- Key labels (optional, visible at high zoom) -->
${keyLabels}
<!-- Trackpad outline -->
<polygon points="${face(-129, 257, 258, 167)}" fill="none" stroke="#48494e" stroke-width=".9"/>
<!-- Front edge lip -->
<path d="M2 56H698V59Q697 71 677 71H23Q3 71 2 59Z" fill="url(#lip)" stroke="#17181b" stroke-width=".7"/>
<!-- MagSafe 3 port indicator (left side, near front) -->
<rect x="${(350 + (-300) * (4400 / (4400 - 0))).toFixed(2)}" y="52" width="12" height="8" rx="2" fill="#1a1a1d" stroke="#36373c"/>
<!-- Thunderbolt 4 ports (left side, three) -->
<rect x="${(350 + (-300) * (4400 / (4400 - 80))).toFixed(2)}" y="48" width="10" height="6" rx="1.5" fill="#1a1a1d" stroke="#36373c"/>
<rect x="${(350 + (-300) * (4400 / (4400 - 110))).toFixed(2)}" y="48" width="10" height="6" rx="1.5" fill="#1a1a1d" stroke="#36373c"/>
<rect x="${(350 + (-300) * (4400 / (4400 - 140))).toFixed(2)}" y="48" width="10" height="6" rx="1.5" fill="#1a1a1d" stroke="#36373c"/>
<!-- HDMI + SDXC (right side) -->
<rect x="${(350 + (270) * (4400 / (4400 - 80))).toFixed(2)}" y="48" width="16" height="6" rx="1.5" fill="#1a1a1d" stroke="#36373c"/>
<rect x="${(350 + (270) * (4400 / (4400 - 110))).toFixed(2)}" y="48" width="12" height="6" rx="1.5" fill="#1a1a1d" stroke="#36373c"/>
<!-- Headphone jack (right side, front) -->
<circle cx="${(350 + (295) * (4400 / (4400 - 0))).toFixed(2)}" cy="56" r="3.5" fill="#1a1a1d" stroke="#36373c" stroke-width="0.5"/>
</svg>`;