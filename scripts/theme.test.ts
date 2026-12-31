import assert from "node:assert/strict";
import {
  themes,
  communityColors,
  outlined,
} from "../apps/mobile/src/design.ts";

import {
  controlRadius, surfaceRadius,
  colors,
  darkColors,
  subjectAbbreviation,
} from "../packages/shared/design.ts";

for (const [name, expected] of [
  ["Applied Mathematics · A", "AM"],
  ["Computer Science", "CS"],
  ["Introduction to the Arts", "IA"],
  ["History", "HIS"],
  ["CS101", "CS101"],
  ["CS 101", "CS101"],
  ["  Math 101  ", "M101"],
  ["Éducation physique", "ÉP"],
  ["  ", ""],
])
  assert.equal(subjectAbbreviation(name), expected);

function luminance(hex: string) {
  return [1, 3, 5].reduce((total, index, i) => {
    const v = parseInt(hex.slice(index, index + 2), 16) / 255;
    const linear = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return total + linear * [0.2126, 0.7152, 0.0722][i];
  }, 0);
}

function checkText(text: string, background: string) {
  const [a, b] = [luminance(text), luminance(background)];
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert(ratio >= 4.5, text + " on " + background + " contrast " + ratio);
}

for (const mode of ["light", "dark"] as const) {
  const theme = themes[mode],
    surface = communityColors[mode];
  checkText(theme.ink, theme.canvas);
  checkText(surface.muted, theme.canvas);
  checkText(theme.ink, surface.incoming);
  checkText(theme.onPrimary, surface.outgoing);
  checkText(theme.ink, surface.secondary);
  assert.equal(outlined(mode).borderRadius, controlRadius);
  assert(controlRadius > surfaceRadius);
  assert(outlined(mode).minHeight >= 56);
}
for (const c of [colors, darkColors]) {
  for (const fill of [
    c.accent,
    c.primary,
    c.pressed,
    c.danger,
    c.dangerPressed,
  ])
    checkText(c.onPrimary, fill);
  for (const surface of [c.canvas, c.paper, c.surface, c.selected])
    for (const text of [
      c.ink,
      c.muted,
      c.placeholder,
      c.accent,
      c.primary,
      c.pressed,
      c.danger,
      c.positive,
      c.warning,
    ])
      checkText(text, surface);
}

const storage = new Map<string, string>([["aq.appearance", "dark"]]);
const properties = new Map<string, string>();
const root = {
  dataset: {} as Record<string, string>,
  style: {
    setProperty: (name: string, value: string) => properties.set(name, value),
  },
};
let systemIsDark = false;
let onSystemChange = () => {};
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  },
});
Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: {
    matchMedia: () => ({
      get matches() {
        return systemIsDark;
      },
      addEventListener: (_event: string, listener: () => void) => {
        onSystemChange = listener;
      },
    }),
  },
});
const favicon = { href: "" };
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: { documentElement: root, querySelector: () => favicon },
});

const { applyAppearance, currentAppearance } =
  await import("../apps/instructor-web/src/theme.ts");

assert.equal(currentAppearance(), "dark");
applyAppearance("dark");
assert.equal(storage.get("aq.appearance"), "dark");
assert.equal(root.dataset.theme, "dark");
assert.equal(properties.get("--canvas"), darkColors.canvas);
assert.equal(properties.get("--on-primary"), darkColors.onPrimary);
const darkIcon = favicon.href;
assert.match(darkIcon, /^data:image\/svg\+xml/);

applyAppearance("system");
systemIsDark = true;
onSystemChange();
assert.equal(storage.get("aq.appearance"), "system");
assert.equal(root.dataset.theme, "dark");
assert.equal(properties.get("--canvas"), darkColors.canvas);

systemIsDark = false;
onSystemChange();
assert.equal(root.dataset.theme, "light");
assert.equal(properties.get("--canvas"), "#FFFFFF");
assert.notEqual(darkIcon, favicon.href);
assert.equal(properties.get("--primary"), "#003153");

const { palette, updatePalette } = await import("../apps/mobile/palette.ts");
const sharedPalette = palette;
updatePalette("dark", "light");
assert.equal(palette.ink, "#F5F5F5");
assert.equal(palette.muted, darkColors.muted);
assert.equal(palette.canvas, "#101010");
assert.equal(palette.paper, "#1C1C1C");
assert.equal(palette.surface, "#252525");
assert.equal(palette.field, palette.surface);
assert.equal(palette.line, "#333333");
for (const key of ["canvas","paper","surface","group","field","ink","muted","selected","line","border","backdrop"] as const)
  assert.equal(palette[key], darkColors[key], key);
const mobilePrimary = palette.primary;
assert.equal(palette, sharedPalette);
updatePalette("light", "light");
assert.equal(palette.ink, "#1F2937");
assert.equal(palette.primary, mobilePrimary);

const { pdfViewerHtml } = await import("../apps/server/pdf-viewer.ts");
const darkViewer = pdfViewerHtml("nonce", "dark");
assert(darkViewer.includes("--canvas:" + darkColors.canvas));
assert(darkViewer.includes("--ink:" + darkColors.ink));
assert.match(darkViewer, /canvas\{[^}]*background:#fff/);
const systemViewer = pdfViewerHtml("nonce", "system");
assert.match(systemViewer, /prefers-color-scheme:dark/);

console.log("Web and mobile theme persistence passed");
