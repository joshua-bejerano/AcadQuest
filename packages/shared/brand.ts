import { logoSvg } from "./cogni.ts";
export const credit = "Designed and developed by Joshua A. Bejerano.";

export const mark = {
  light: logoSvg("mark", "light"),
  dark: logoSvg("mark", "dark"),
  monochrome: logoSvg("mark", "white"),
};
const uri = (svg: string) => "data:image/svg+xml," + encodeURIComponent(svg);
export const markUrl = {
  light: uri(mark.light),
  dark: uri(mark.dark),
  white: uri(mark.monochrome),
};

export const logoUrl = {
  light: uri(logoSvg("logo", "light")),
  dark: uri(logoSvg("logo", "dark")),
};
