export const credit = "Designed and developed by Joshua A. Bejerano.";

// Two ascending strokes share the same slope across the open counter of the A.
export const ascent =
  "M4 78 44 15Q48 9 55 9H68Q74 9 71 14L29 81Q26 86 20 86H8Q-1 86 4 78Z";
export const step =
  "M74 29Q77 24 79 30L93 79Q95 86 88 86H74Q69 86 68 81L65 71H47Q42 71 45 66L52 55Q54 52 59 52Z";
export const brandBlue = "#2457C5";
export const brandIce = "#91BBFF";

function symbol(fill: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="${fill}"><path d="${ascent}"/><path d="${step}"/></svg>`;
}
export const mark = {
  light: symbol(brandBlue),
  dark: symbol(brandIce),
  monochrome: symbol("#FFFFFF"),
};

const uri = (svg: string) => "data:image/svg+xml," + encodeURIComponent(svg);
export const markUrl = {
  light: uri(mark.light),
  dark: uri(mark.dark),
  white: uri(mark.monochrome),
};
