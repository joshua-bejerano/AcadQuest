import { blues } from "./design.ts";

export const credit = "Designed and developed by Joshua A. Bejerano.";

// Both panels use the same coordinate space as the reference artwork.
const back =
  "M332 555C332 518 355 482 394 466L706 300C748 278 799 309 799 357V756L496 922L389 870C354 855 332 824 332 787Z";
const front =
  "M495 677C495 647 512 620 540 607L850 464C886 447 924 476 924 513V771C924 799 906 827 880 837L569 963C533 977 495 953 495 913Z";
// Leave a narrow reveal between the two panels when Android applies one tint.
const insetBack =
  "M332 555C332 518 355 482 394 466L706 300C748 278 799 309 799 357V455L527 580C489 598 465 634 465 677V907L389 870C354 855 332 824 332 787Z";

function symbol(variant: "light" | "dark" | "monochrome") {
  const mono = variant === "monochrome";
  const dark = variant === "dark";
  const gradients = `<defs>
<linearGradient id="back" x1="35%" y1="9%" x2="71%" y2="90%">
  <stop stop-color="${dark ? blues.azure : "#0062A1"}"/>
  <stop offset="1" stop-color="${dark ? "#125483" : blues.midnight}"/>
</linearGradient>
<linearGradient id="front" x1="17%" y1="23%" x2="70%" y2="87%">
  <stop stop-color="${dark ? "#D3F2FF" : "#A5E1FF"}"/>
  <stop offset=".4" stop-color="${dark ? blues.sky : "#53AEF7"}"/>
  <stop offset="1" stop-color="${dark ? "#208AE3" : "#0065BC"}"/>
</linearGradient>
</defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="288 290 680 680">
${mono ? "" : gradients}
<path fill="${mono ? "white" : "url(#back)"}" d="${mono ? insetBack : back}"/>
<path fill="${mono ? "white" : "url(#front)"}" d="${front}"/>
</svg>`;
}

export const mark = {
  light: symbol("light"),
  dark: symbol("dark"),
  monochrome: symbol("monochrome"),
};

const uri = (svg: string) => "data:image/svg+xml," + encodeURIComponent(svg);
export const markUrl = { light: uri(mark.light), dark: uri(mark.dark) };
