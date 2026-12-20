import {
  colors,
  themeColors,
  type Appearance,
} from "../../packages/shared/design";

export type Palette = Record<keyof typeof colors, string> & { hero: string };
export const palette: Palette = { ...colors, hero: colors.surface };

export function updatePalette(
  appearance: Appearance,
  system: "light" | "dark" | "unspecified",
) {
  Object.assign(palette, themeColors(appearance, system));
  palette.hero = palette.surface;
}
