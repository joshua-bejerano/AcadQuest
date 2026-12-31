export const blues = {
  prussian: "#003153",
  midnight: "#00233C",
  ocean: "#14669E",
  azure: "#419CDE",
  sky: "#89CBFF",
  ice: "#B8E1FF",
  mist: "#EFF6FC",
  deep: "#122C40",
};

export const colors = {
  canvas: "#FFFFFF",
  paper: "#FFFFFF",
  outgoing: "#393939",
  onOutgoing: "#FFFFFF",
  surface: "#F7F7F7",
  field: "#F2F2F2",
  group: "#F7F7F7",
  accent: blues.prussian,
  primary: blues.prussian,
  onPrimary: "#FFFFFF",
  pressed: blues.midnight,
  selected: blues.mist,
  backdrop: "rgba(0, 0, 0, 0.4)",
  pdfInk: "#B42318",
  pdfSurface: "#FEECEB",
  wordInk: "#185ABD",
  wordSurface: "#EAF2FF",
  ink: "#222222",
  muted: "#6A6A6A",
  tertiary: "#707070",
  placeholder: "#707070",
  disabled: "#B0B0B0",
  border: "#DDDDDD",
  strong: "#B0B0B0",
  line: "#EBEBEB",
  success: "#008A05",
  positive: "#087009",
  error: "#C13515",
  danger: "#C13515",
  dangerPressed: "#A52D12",
  warning: "#995607",
};
export type Appearance = "system" | "light" | "dark";
export const darkColors: Record<keyof typeof colors, string> = {
  canvas: "#101010",
  paper: "#1C1C1C",
  outgoing: "#424242",
  onOutgoing: "#FFFFFF",
  surface: "#252525",
  field: "#252525",
  group: "#1C1C1C",
  accent: blues.sky,
  primary: blues.sky,
  onPrimary: "#1C1C1C",
  pressed: blues.ice,
  selected: "#333333",
  backdrop: "rgba(0, 0, 0, 0.6)",
  pdfInk: "#FF8A6B",
  pdfSurface: "#3B2420",
  wordInk: "#8DB7FF",
  wordSurface: "#1C2A3F",
  ink: "#F5F5F5",
  muted: "#B3B3B3",
  tertiary: "#A3A3A3",
  placeholder: "#A3A3A3",
  disabled: "#737373",
  border: "#515151",
  strong: "#696969",
  line: "#333333",
  success: "#8DE290",
  positive: "#9BE79B",
  error: "#FF8A6B",
  danger: "#FF8A6B",
  dangerPressed: "#FF9C80",
  warning: "#F7C56A",
};
export function themeColors(
  appearance: Appearance,
  system: "light" | "dark" | "unspecified" = "light",
) {
  return appearance === "dark" || (appearance === "system" && system === "dark")
    ? darkColors
    : colors;
}
// Expanded search, controls and content surfaces share one curve.
export const surfaceRadius = 24;
export const controlRadius = 999;
export const sizes = {
  cardInset: 20,
  gap: 16,
  gutter: 20,
  nativePageWidth: 680,
  webPageWidth: 1440,
  navIcon: 30,
  navCompactIcon: 25,
  tabIcon: 28,
  navMenuIcon: 27,
  navGap: 4,
  cardRadius: surfaceRadius,
  controlRadius,
  rowGap: 14,
  touch: 48,
  fieldHeight: 56,
  actionHeight: 50,
  sheetRadius: surfaceRadius,
  controlIcon: 22,
  radius: surfaceRadius,
  control: 44,
  buttonIcon: 18,
  buttonGap: 8,
  buttonPadding: 16,
  icon: 24,
  body: 16,
  detail: 14,
  section: 21,
  title: 28,
  caption: 13,
};
export const motionTiming = {
  pressMs: 100,
  feedbackMs: 150,
  panelMs: 210,
  enterMs: 300,
  pulseMs: 740,
  floatMs: 860,
  loaderMs: 1050,
} as const;
export const spacing = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80] as const;
export const shadow = "0 2px 8px rgba(0,0,0,0.08)";
export const floatingShadow = "0 4px 20px rgba(0,0,0,0.10)";
export const greeting = (hour: number) =>
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
// Section names are often appended to the subject with a middle dot.
export function subjectAbbreviation(name: string) {
  const words =
    name
      .split("·")[0]
      .normalize()
      .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const significant = words.filter(
    (word) => !/^(the|and|of|for|in|to|on|a|an)$/i.test(word),
  );
  const parts = significant.length ? significant : words;
  if (!parts.length) return Array.from(name.trim()).slice(0, 2).join("");
  if (parts.length === 1) {
    const word = parts[0];
    return Array.from(word)
      .slice(0, word === word.toUpperCase() ? 6 : 3)
      .join("")
      .toUpperCase();
  }
  const abbreviation = parts
    .slice(0, 4)
    .map((word, index) => {
      if (/^\d+$/.test(word)) return word;
      if (index === 0 && /^[A-Z]{2,4}$/.test(word) && /^\d/.test(parts[1]))
        return word;
      return Array.from(word)[0];
    })
    .join("");
  return Array.from(abbreviation.toUpperCase()).slice(0, 6).join("");
}

export function sectionLabel(section?: string) {
  const name = section?.trim();
  return !name || /^section\b/i.test(name) ? name : "Section " + name;
}
