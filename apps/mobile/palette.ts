import { createContext } from "react";
import { themes } from "./src/design";
import type { Appearance } from "../../packages/shared/design";

export type Palette = (typeof themes)[keyof typeof themes];
// Keep the reference stable for shared controls and rebuild themed styles in applyTheme.
export const palette: Palette = { ...themes.light };
export function updatePalette(
  appearance: Appearance,
  system: "light" | "dark" | "unspecified",
) {
  const dark =
    appearance === "dark" || (appearance === "system" && system === "dark");
  Object.assign(palette, dark ? themes.dark : themes.light);
}

export const ThemeMode = createContext<Palette["mode"]>("light");

export function statusBarStyle(mode: Palette["mode"]) {
  return mode === "dark" ? "light" : "dark";
}
