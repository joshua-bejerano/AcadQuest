// Space Gray iMac Pro (2017), https://support.apple.com/en-us/111995.
// 650 × 516 mm including the flared foot. The 27-inch panel is 598 mm wide.
export const bodyWidth = 696;
export const totalHeight = (bodyWidth * 516) / 650;
export const bezel = 28;
export const screenWidth = bodyWidth - 2 * bezel;
export const screenHeight = (screenWidth * 2880) / 5120;
const seam = screenHeight + 2 * bezel;
export const bodyHeight = seam + 66;

export const desktopWidth = 1536;
export const desktopHeight = (desktopWidth * screenHeight) / screenWidth;
export const desktopScale = screenWidth / desktopWidth;
export const desktopPadding = desktopWidth * 0.05;

export const logoPath = `M348 439Q348 433 355 431Q354 438 348 439Z
 M348 441C337 435 330 447 337 459Q341 466 345 464Q348 462 352 464Q358 466 362 455C355 452 355 445 360 442Q356 437 348 441Z`;

// The edge tapers to 5 mm. Only a sliver of the lower rim is visible at
// this pitch. The glass, lens and chin share the display's tilt.
export const face = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${bodyWidth} ${bodyHeight}">
<defs>
  <linearGradient id="glass" x2="78%" y2="100%">
    <stop stop-color="#232429"/><stop offset="0.34" stop-color="#0c0c0f"/>
    <stop offset="0.8" stop-color="#050507"/><stop offset="1" stop-color="#131316"/>
  </linearGradient>
  <linearGradient id="metal" x2="100%" y2="0">
    <stop stop-color="#424247"/><stop offset="0.009" stop-color="#626267"/>
    <stop offset="0.28" stop-color="#6e6d72"/><stop offset="0.93" stop-color="#525156"/>
    <stop offset="1" stop-color="#48474c"/>
  </linearGradient>
</defs>
<rect width="696" height="482" rx="14" fill="#343339"/>
<rect x="0.8" y="0.6" width="694.4" height="480" rx="13" fill="url(#metal)"/>
<path d="M0.8 ${seam}V14Q0.8 0.6 14 0.6H682Q695.2 0.6 695.2 14V${seam}Z" fill="url(#glass)"/>
<path d="M1 ${seam}H695" stroke="#17171a"/>
<circle cx="348" cy="14" r="3.5" fill="#06060a" stroke="#28282c"/>
<circle cx="348" cy="14" r="1.8" fill="#1d2634"/>
<circle cx="347.5" cy="13.4" r="0.65" fill="#5b6774"/>
<path fill="#111114" d="${logoPath}"/>
</svg>`;

// The stem extends behind the panel. A rolled bend reflects the light
// above the foreshortened 203 mm deep foot and its contact shadow.
export const standBounds = {
  x: (bodyWidth - 480) / 2,
  y: totalHeight - 96,
  w: 480,
  h: 120,
};
export const stand = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 120">
<defs>
  <linearGradient id="stem" x2="0" y2="100%">
    <stop stop-color="#17171b"/><stop offset="0.24" stop-color="#27272c"/>
    <stop offset="0.73" stop-color="#66656b"/><stop offset="0.88" stop-color="#818085"/>
    <stop offset="0.96" stop-color="#99989c"/><stop offset="1" stop-color="#45444a"/>
  </linearGradient>
  <linearGradient id="base" x2="0" y2="100%">
    <stop stop-color="#37363c"/><stop offset="0.4" stop-color="#69686e"/>
    <stop offset="1" stop-color="#97969b"/>
  </linearGradient>
  <linearGradient id="lip">
    <stop stop-color="#49484d"/><stop offset="0.04" stop-color="#adacb1"/>
    <stop offset="0.12" stop-color="#747378"/><stop offset="0.9" stop-color="#56555a"/>
    <stop offset="0.97" stop-color="#96959a"/><stop offset="1" stop-color="#424146"/>
  </linearGradient>
  <radialGradient id="shadow">
    <stop stop-color="#070610" stop-opacity="0.52"/><stop offset="1" stop-color="#070610" stop-opacity="0"/>
  </radialGradient>
</defs>
<ellipse cx="240" cy="96" rx="240" ry="23" fill="url(#shadow)" opacity="0.46"/>
<ellipse cx="240" cy="96" rx="136" ry="5" fill="url(#shadow)"/>
<path d="M182 0H298L310 79H170Z" fill="url(#stem)" stroke="#45444a" stroke-width="0.6"/>
<path d="M170 78H310Q311 82 321 85L345 91H135L159 85Q169 82 170 78Z" fill="url(#base)"/>
<rect x="135" y="91" width="210" height="5" rx="2" fill="url(#lip)" stroke="#37363c" stroke-width="0.6"/>
<path d="M138 91H342" stroke="#b5b4ba" stroke-width="0.7"/>
</svg>`;
