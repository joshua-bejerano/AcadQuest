import {
  shadow,
  themeColors,
  type Appearance,
} from "../../packages/shared/design.ts";

const paths = {
  previous: "M15 18l-6-6 6-6",
  next: "M9 18l6-6-6-6",
  minus: "M5 12h14",
  plus: "M5 12h14M12 5v14",
  fullscreen: "M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
};
function button(id: keyof typeof paths, label: string) {
  return (
    '<button id="' +
    id +
    '" title="' +
    label +
    '" aria-label="' +
    label +
    '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    paths[id] +
    '"/></svg></button>'
  );
}
export function pdfViewerHtml(
  nonce: string,
  appearance: Appearance = "system",
) {
  const variables = (scheme: Appearance) => {
    const color = themeColors(scheme, scheme === "dark" ? "dark" : "light");
    const colorScheme = scheme === "dark" ? "dark" : "light";
    return `:root{color-scheme:${colorScheme};--canvas:${color.canvas};--paper:${color.paper};--surface:${color.surface};--ink:${color.ink};--muted:${color.muted};--border:${color.border};--line:${color.line};--primary:${color.primary};--selected:${color.selected}}`;
  };
  const theme =
    appearance === "system"
      ? `${variables("light")}@media(prefers-color-scheme:dark){${variables("dark")}}`
      : variables(appearance);
  return `<!doctype html><html lang="en">
 <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>Lesson document</title>
 <style>
 *{box-sizing:border-box}
 ${theme}
 html,body{margin:0;height:100%;overflow:hidden;color:var(--ink);font:14px system-ui,sans-serif;background:var(--canvas)}
 body{display:flex;flex-direction:column}
 nav,nav div{display:flex;align-items:center;justify-content:center;flex-wrap:wrap}
 nav{gap:0 16px;padding:4px;border-bottom:1px solid var(--border);background:var(--paper);flex:none}
 button,select{border:none;background:transparent;color:inherit;font:inherit;cursor:pointer;height:44px;border-radius:12px}
 button{width:44px;display:grid;place-items:center}
 select{max-width:145px;padding:0 6px}
 button:enabled:hover,select:hover{color:var(--primary)}
 option{color:var(--ink);background:var(--paper)}
 :focus-visible{outline:2px solid var(--ink);outline-offset:-2px}
 button:active,button[aria-pressed=true]{background:var(--selected)}
 button:disabled{opacity:.35;cursor:default}
 svg{width:21px;height:21px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
 output{min-width:52px;text-align:center;font-variant-numeric:tabular-nums}
 main{overflow:auto;flex:1;min-height:0;padding:12px;background:var(--surface);overscroll-behavior:contain}
 canvas{display:block;margin:auto;box-shadow:${shadow};background:#fff}
 [hidden]{display:none}
 #status{text-align:center;padding:12px;max-width:42ch;margin:auto;color:var(--ink)}
 #status button{width:auto;margin:8px auto 0;padding:0 12px;border:1px solid var(--border)}
 @media(max-width:560px){nav{justify-content:space-evenly;gap:0}nav div:nth-child(2){order:3;width:100%}}
 </style></head>
 <body>
 <nav aria-label="Document controls">
 <div>${button("previous", "Previous page")}<output id="count" aria-live="polite"></output>${button("next", "Next page")}</div>
 <div>${button("minus", "Zoom out")}<output id="percent"></output>${button("plus", "Zoom in")}
 <select id="scale" aria-label="Page size"><option value="width">Fit to width</option><option value="page">Fit to page</option><option value="actual">Actual size (100%)</option><option value="custom" hidden>Custom</option></select></div>
 <div>${button("fullscreen", "Full screen")}${button("download", "Download document")}</div>
 </nav>
 <main aria-label="Document page"><div id="status" role="status">Preparing document…</div><canvas hidden></canvas></main>
 <script type="module" nonce="${nonce}" src="/api/v1/pdfjs/viewer.mjs"></script></body></html>`;
}
