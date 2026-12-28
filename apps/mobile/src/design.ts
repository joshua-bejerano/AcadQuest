import { cogni } from "./cogni";
import { colors, darkColors, sizes } from "../../../packages/shared/design";
export const cameraBackground = "#111111";
export const layout = {
  ...sizes,
  gap: 12,
  sectionGap: 28,
  inset: 20,
  field: 56,
  button: 50,
  bar: 62,
  category: 44,
  thumbnail: 72,
};
export const radius = {
  media: 20,
  feature: 24,
  field: 12,
  sheet: 30,
  pill: 999,
};
export const ratio = { tile: 1.05, wide: 1.65, hero: 1.14 };
export const symbols = { control: 22, nav: 24, small: 18, stroke: 1.65 };
export const elevation = (theme: { shadow: string }) => ({
  shadowOffset: { width: 0, height: 4 },
  shadowRadius: 12,
  shadowOpacity: 0.12,
  shadowColor: theme.shadow,
  elevation: 4,
});
export const typography = {
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.7,
  },
  heading: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: "700",
    letterSpacing: -0.45,
  },
  card: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "400" },
  label: { fontSize: 16, lineHeight: 21, fontWeight: "600" },
} as const;

const actions = {
  primary: cogni.blue,
  pressed: "#1A439D",
  onPrimary: "#FFFFFF",
  destructive: "#B42318",
  dangerPressed: "#8E1B12",
};
const neutral = {
  canvas: "#101010",
  card: "#1C1C1C",
  raised: "#252525",
  border: "#333333",
  text: "#F5F5F5",
  secondary: "#A1A1A1",
};
export const themes = {
  light: {
    ...colors,
    ...actions,
    shadow: "#122542",
    raised: "#FFFFFF",
    mode: "light" as const,
    accent: cogni.navy,
    ink: cogni.text,
    selected: "#E9EDFF",
    muted: "#45556B",
    tertiary: "#536174",
    placeholder: "#536174",
    strong: "#72819A",
    border: "#C1CDDE",
    line: "#E1E8F1",
    surface: cogni.neutral,
    group: "#EDF2FB",
    field: "#FFFFFF",
    success: "#11683D",
    positive: "#11683D",
    danger: actions.destructive,
    warning: "#844804",
    disabled: "#45556B",
    disabledFill: "#E3EAF5",
    backdrop: "rgba(12,20,35,.38)",
    orb: "#FFFFFF54",
    orbit: "#FFFFFFBF",
    brand: actions.primary,
  },
  dark: {
    ...darkColors,
    ...actions,
    shadow: "#000000",
    raised: neutral.raised,
    mode: "dark" as const,
    canvas: neutral.canvas,
    paper: neutral.card,
    surface: neutral.raised,
    group: neutral.card,
    field: neutral.raised,
    ink: neutral.text,
    accent: cogni.light,
    selected: neutral.border,
    muted: neutral.secondary,
    tertiary: neutral.secondary,
    placeholder: neutral.secondary,
    strong: "#888888",
    border: neutral.border,
    line: neutral.border,
    disabled: neutral.secondary,
    disabledFill: neutral.raised,
    wordSurface: neutral.raised,
    pdfSurface: neutral.raised,
    danger: "#FFA69A",
    error: "#FFA69A",
    backdrop: "rgba(0,0,0,.64)",
    orb: "#FFFFFF0D",
    orbit: "#FFFFFF35",
    brand: cogni.light,
  },
};
export const glass = {
  height: 60,
  padding: 4,
  button: 48,
  gap: 6,
  margin: 14,
  clearance: 12,
  blur: 52,
  shadow: "#102851",
  darkShadow: "#000000",
  light: {
    rim: "#FFFFFFDC",
    tint: "#F8F8F873",
    activeTint: "#EEEEEEB3",
    frost: "#F8F8F873",
    fallback: "#F8F8F8EC",
    indicator: "#0B1F441A",
    selection: "#F7F7F759",
  },
  dark: {
    rim: "#FFFFFF35",
    tint: undefined,
    activeTint: undefined,
    frost: "#1C1C1C6B",
    fallback: "#1C1C1CEC",
    indicator: "#FFFFFF25",
    selection: "#00000022",
  },
};
export const motion = {
  floatMs: 2400,
  advanceMs: 4600,
  parallax: 34,
  drift: 8,
  spring: { stiffness: 162, damping: 21, mass: 0.86 },
};

export const pastels = {
  sky: { light: "#DCEBFF", dark: themes.dark.paper },
  mint: { light: "#D8F4EA", dark: themes.dark.paper },
  lavender: { light: "#EAE4FF", dark: themes.dark.paper },
  peach: { light: "#FFE5DC", dark: themes.dark.paper },
  cream: { light: "#FFF0CD", dark: themes.dark.paper },
};

export const contentInset = 24;
export const communityColors = {
  light: {
    inputBorder: "#D5D5D5",
    muted: "#717171",
    surface: "#F7F7F7",
    secondary: "#EBEBEB",
    divider: "#DDDDDD",
    outgoing: "#393939",
    incoming: "#F7F7F7",
  },
  dark: {
    inputBorder: "#505050",
    muted: neutral.secondary,
    surface: neutral.card,
    secondary: neutral.raised,
    divider: neutral.border,
    outgoing: "#424242",
    incoming: neutral.raised,
  },
};

export const outlined = (mode: "light" | "dark") => ({
  borderRadius: 16,
  minHeight: 58,
  paddingHorizontal: 18,
  borderWidth: 1,
  borderColor: communityColors[mode].inputBorder,
});
