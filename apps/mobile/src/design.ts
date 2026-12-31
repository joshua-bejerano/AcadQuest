import { cogni } from "./cogni";
import { colors, darkColors, sizes, motionTiming } from "../../../packages/shared/design";
export const cameraBackground = "#111111";
export const layout = {
  ...sizes,
  gap: sizes.rowGap,
  sectionGap: 28,
  inset: sizes.gutter,
  field: sizes.fieldHeight,
  button: sizes.actionHeight,
  bar: 62,
  category: 44,
  thumbnail: 72,
};
export const radius = {
  media: sizes.cardRadius,
  feature: sizes.cardRadius,
  field: sizes.controlRadius,
  sheet: sizes.sheetRadius,
  pill: sizes.controlRadius,
  circle: sizes.controlRadius,
};
export const ratio = { tile: 1.05, wide: 1.65, hero: 1.14 };
export const symbols = { control: sizes.controlIcon, nav: sizes.icon, small: sizes.buttonIcon, stroke: 1.65 };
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
    raised: darkColors.surface,
    mode: "dark" as const,
    accent: cogni.light,
    strong: "#888888",
    disabled: darkColors.muted,
    disabledFill: darkColors.surface,
    wordSurface: darkColors.surface,
    pdfSurface: darkColors.surface,
    danger: "#FFA69A",
    error: "#FFA69A",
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
    frost: darkColors.paper + "6B",
    fallback: darkColors.paper + "EC",
    indicator: "#FFFFFF25",
    selection: "#00000022",
  },
};
export const motion = {
  ...motionTiming,
  pressedOpacity: 0.76,
  pressedScale: 0.985,
  paradeMs: 3900,
  spring: { stiffness: 162, damping: 23, mass: 0.86, overshootClamping: true },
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
    outgoing: colors.outgoing,
    incoming: "#F7F7F7",
  },
  dark: {
    inputBorder: darkColors.border,
    muted: darkColors.muted,
    surface: darkColors.paper,
    secondary: darkColors.surface,
    divider: darkColors.line,
    outgoing: darkColors.outgoing,
    incoming: darkColors.surface,
  },
};

export const outlined = (mode: "light" | "dark") => ({
  borderRadius: sizes.controlRadius,
  minHeight: 58,
  paddingHorizontal: 18,
  borderWidth: 1,
  borderColor: communityColors[mode].inputBorder,
});
