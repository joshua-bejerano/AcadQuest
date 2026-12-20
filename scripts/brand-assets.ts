// Run with node --import tsx scripts/brand-assets.ts after changing the shared mark.
import { chromium } from "playwright";
import { mark } from "../packages/shared/brand.ts";
import { blues, colors, darkColors } from "../packages/shared/design.ts";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 1024 },
  });
  async function render(
    name: string,
    svg: string,
    scale: number,
    background = "transparent",
  ) {
    await page.setContent(`<style>
      body { margin:0; display:grid; place-items:center; height:100vh; background:${background} }
      svg { width:${scale}%; height:${scale}% }
    </style>${svg}`);
    await page.screenshot({
      path: `apps/mobile/assets/${name}.png`,
      omitBackground: background === "transparent",
    });
  }
  // The platform supplies the corner mask and shadow around the launcher tile.
  await render("icon", mark.light, 73, colors.canvas);
  await render(
    "icon-dark",
    mark.dark,
    73,
    `linear-gradient(${blues.deep}, ${darkColors.canvas})`,
  );
  await render("android-icon-background", "", 100, colors.canvas);
  // Keep the angled corners inside the 66 dp safe circle on a 108 dp canvas.
  const adaptiveScale = 54;
  await render("android-icon-foreground", mark.light, adaptiveScale);
  await render("android-icon-monochrome", mark.monochrome, adaptiveScale);
  await render("splash-icon", mark.light, 92);
  await render("splash-icon-dark", mark.dark, 92);
  await page.setViewportSize({ width: 64, height: 64 });
  await render("favicon", mark.light, 100);
} finally {
  await browser.close();
}
