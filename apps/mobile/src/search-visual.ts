import type { SearchTone } from "../../../packages/shared/search";
import { palette as c } from "../ui";

const light: Record<Exclude<SearchTone, "accent">, [string, string, string]> = {
  blue: ["#145F91", "#EAF4FB", "#C9E2F3"],
  teal: ["#087E83", "#E8F6F4", "#C6E7E3"],
  indigo: ["#5A50A4", "#F0EEFA", "#DAD6F1"],
  warm: ["#985022", "#FCF0E8", "#F0D4C1"],
  people: ["#426476", "#EBF2F5", "#D0E0E7"],
  gold: ["#805B00", "#F8F2E1", "#E9DBB2"],
};
const dark: Record<Exclude<SearchTone, "accent">, [string, string, string]> = {
  blue: ["#89CBFF", "rgba(65,156,222,0.17)", "rgba(137,203,255,0.26)"],
  teal: ["#77D5CC", "rgba(40,170,157,0.16)", "rgba(119,213,204,0.25)"],
  indigo: ["#B8B1FF", "rgba(114,102,210,0.17)", "rgba(184,177,255,0.25)"],
  warm: ["#F2A77C", "rgba(192,102,51,0.17)", "rgba(242,167,124,0.24)"],
  people: ["#A9C8D8", "rgba(79,122,145,0.18)", "rgba(169,200,216,0.23)"],
  gold: ["#E6C777", "rgba(166,125,34,0.18)", "rgba(230,199,119,0.24)"],
};

export function searchVisual(tone: SearchTone) {
  if (tone === "accent")
    return { ink: c.primary, tint: c.selected, edge: c.border };
  const [ink, tint, edge] = c.canvas === "#121212" ? dark[tone] : light[tone];
  return { ink, tint, edge };
}
