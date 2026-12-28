export const laurel = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 80">
<defs><linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
<stop stop-color="#b3b7c1"/><stop offset=".48" stop-color="#545860"/><stop offset=".51" stop-color="#373a41"/><stop offset="1" stop-color="#141518"/></linearGradient></defs>
<path d="M16 14Q3 49 34 60Q47 75 27 77" stroke="#555860" fill="none" stroke-width="3" stroke-linecap="round"/>
${[
  [16, 2, 0],
  [5, 20, -22],
  [2, 42, -55],
  [12, 61, -90],
]
  .map(
    ([x, y, a]) =>
      `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0Q16 13 0 27Q-16 13 0 0Z" fill="url(#leaf)" stroke="#26282c" stroke-width=".8"/>`,
  )
  .join("")}</svg>`;
