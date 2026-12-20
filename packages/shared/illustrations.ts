import { blues } from "./design.ts";

// Original miniature objects for the academic category rail.
const page =
  '<rect x="13" y="9" width="40" height="47" rx="6" fill="url(#paper)"/><path d="M21 22h22M21 30h20M21 38h12" stroke="#91817b" stroke-width="3" stroke-linecap="round"/>';
const pencil =
  '<g transform="rotate(35 44 36)"><rect x="40" y="12" width="9" height="36" rx="3" fill="url(#gold)"/><path d="M40 46h9l-4.5 10z" fill="#613e2a"/><path d="M40 18h9" stroke="#fff" stroke-width="4"/></g>';
const head =
  '<circle cx="32" cy="22" r="13" fill="url(#gold)"/><path d="M10 55q0-22 22-22t22 22" fill="url(#blue)"/>';
const art = {
  Dashboard:
    '<rect x="7" y="9" width="50" height="46" rx="8" fill="url(#paper)"/><path d="M17 46V34h7v12m5 0V25h7v21m5 0V18h7v28" fill="url(#blue)"/><path d="M14 49h37" stroke="#88776b" stroke-width="3" stroke-linecap="round"/>',
  Settings:
    '<circle cx="32" cy="32" r="24" fill="url(#paper)"/><path d="M28 9h8l2 7 6 3 6-3 5 7-5 5v8l5 5-5 7-7-2-6 4-2 7h-8l-2-7-6-4-7 2-5-7 5-5v-8l-5-5 5-7 7 3 6-3z" fill="url(#blue)"/><circle cx="32" cy="32" r="8" fill="#fffefa" stroke="url(#blue)" stroke-width="3"/>',
  Classes:
    '<path fill="url(#paper)" d="M9 28h46v28H9z"/><path fill="url(#blue)" d="M2 29L32 6l30 23z"/><circle cx="32" cy="20" r="4" fill="white"/><path d="M15 34v15m9-15v15m16-15v15m9-15v15" stroke="#a77155" stroke-width="5"/><path stroke="url(#blue)" stroke-width="6" d="M5 54h54"/>',
  Lessons:
    '<g transform="rotate(-10 32 32)"><rect x="10" y="8" rx="6" width="43" height="48" fill="url(#blue)"/><rect x="14" y="46" rx="4" width="40" height="8" fill="url(#paper)"/><path stroke="white" stroke-width="3" d="M19 9v35M25 20h20M25 27h14"/></g>',
  Quizzes: page + pencil,
  Assessments:
    page +
    '<circle cx="44" cy="43" r="14" fill="#008a65"/><path d="M37 43l5 5 10-11" stroke="#fff" fill="none" stroke-width="4"/>',
  Activities:
    '<rect x="12" y="14" width="39" height="40" fill="url(#gold)" rx="7"/>' +
    pencil,
  Grades:
    page +
    '<path d="M21 51V40h6v11zm10 0V35h6v16zm10 0V29h6v22z" fill="url(#blue)"/>',
  Rewards:
    '<path d="M32 22C-5 1 35 0 32 22C31 0 69 1 32 22" fill="none" stroke="url(#blue)" stroke-width="6"/><rect x="9" y="23" width="46" height="33" rx="6" fill="url(#blue)"/><rect x="5" y="18" width="54" height="12" rx="4" fill="url(#blue)"/><path stroke="#ffd16d" stroke-width="9" d="M32 17v39"/>',
  Achievements:
    '<path d="M13 5h13l12 24H25zM51 5H38L26 29h13z" fill="url(#blue)"/><circle cx="32" cy="38" r="20" fill="url(#gold)"/><path d="M32 24l4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z" fill="#fff6bd"/>',
  Students: head,
  Materials:
    '<path d="M5 14h23l6 7h25v32H5z" fill="#e18a11"/>' +
    page +
    '<path d="M4 26h56l-5 28H9z" fill="url(#gold)"/>',
  Calendar:
    '<rect x="9" y="11" width="46" height="44" rx="8" fill="url(#paper)"/><rect x="9" y="10" width="46" height="14" rx="5" fill="url(#blue)"/><path d="M20 6v10M44 6v10" stroke="#594c45" stroke-width="5" stroke-linecap="round"/><path d="M26 32h13l-9 17" fill="none" stroke="#333" stroke-width="5"/>',
};
export type Category = keyof typeof art;
export function illustration(name: Category) {
  const fill = (id: string, a: string, b: string) =>
    '<linearGradient id="' +
    id +
    '" x2="90%" y2="100%"><stop stop-color="' +
    a +
    '"/><stop offset="1" stop-color="' +
    b +
    '"/></linearGradient>';
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>' +
    fill("paper", "#fffefa", "#c9bfb6") +
    fill("blue", blues.azure, blues.prussian) +
    fill("gold", "#fff2a4", "#dd7400") +
    '</defs><ellipse cx="33" cy="56" rx="23" ry="4" fill="#221100" opacity=".09"/>' +
    art[name] +
    "</svg>"
  );
}
