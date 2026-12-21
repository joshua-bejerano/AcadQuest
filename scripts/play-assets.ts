import { chromium } from "playwright";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { mark } from "../packages/shared/brand.ts";
import { blues, colors } from "../packages/shared/design.ts";

const dir = "docs/google-play";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await page.setContent(
    `<style>body{margin:0;background:${colors.canvas};display:grid;height:100vh;place-items:center}svg{width:73%}</style>${mark.light}`,
  );
  // Re-encode as a 32-bit PNG for the store icon.
  const png = await page.screenshot();
  const rgba = await page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 512;
      canvas.getContext("2d")!.drawImage(image, 0, 0);
      return canvas.toDataURL().split(",")[1];
    },
    "data:image/png;base64," + png.toString("base64"),
  );
  writeFileSync(dir + "/icon.png", Buffer.from(rgba, "base64"));
  const font = readFileSync(
    "node_modules/@fontsource/figtree/files/figtree-latin-700-normal.woff2",
  ).toString("base64");
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.setContent(`<style>
    @font-face{font-family:Figtree;src:url(data:font/woff2;base64,${font})}
    body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;gap:50px;
      color:white;font:90px Figtree;letter-spacing:-4px;
      background:radial-gradient(ellipse at 15% 0,${blues.ocean},transparent 70%),linear-gradient(145deg,${blues.prussian},${blues.midnight})}
    svg{width:215px;filter:drop-shadow(0 22px 22px #00162e55)}
    small{display:block;font-size:28px;color:${blues.ice};letter-spacing:-.4px;margin-top:6px}
  </style>${mark.dark}<div>AcadQuest<small>Lessons, activities and assessments</small></div>`);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.screenshot({ path: dir + "/feature.png" });
} finally {
  await browser.close();
}
