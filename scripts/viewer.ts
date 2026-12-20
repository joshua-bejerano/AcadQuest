import assert from "node:assert/strict";
import type { Page } from "playwright";
import { sizes } from "./pageFixtures.ts";

export async function verifyViewer(page: Page, kind: string) {
  const frame = page.frameLocator("iframe.lessonReader");
  const canvas = frame.locator("canvas");
  const mode = frame.getByLabel("Page size");
  await frame.locator('canvas[data-rendered="1"]').waitFor({ timeout: 60000 });
  const click = (name: string) =>
    frame.getByRole("button", { name, exact: true }).click();
  await mode.selectOption("actual");
  await frame.locator("#percent").getByText("100%").waitFor();
  for (const [i, [width, height, label]] of sizes.entries()) {
    if (i) await click("Next page");
    await frame.locator('canvas[data-rendered="' + (i + 1) + '"]').waitFor();
    const rect = await canvas.boundingBox();
    assert(
      rect &&
        Math.abs(rect.width - (width * 96) / 72) < 1 &&
        Math.abs(rect.height - (height * 96) / 72) < 1,
      kind + " " + label + " " + JSON.stringify(rect),
    );
  }
  await click("Previous page");
  await frame.locator('canvas[data-rendered="4"]').waitFor();
  await mode.selectOption("page");
  await frame.locator("main").evaluate(async (el) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (
      el.scrollWidth > el.clientWidth + 1 ||
      el.scrollHeight > el.clientHeight + 1
    )
      throw Error("Fit to page overflow");
  });
  await click("Full screen");
  await page.locator("iframe.expanded").waitFor();
  await page.screenshot({ path: "docs/screens/" + kind + "-fullscreen.png" });
  await click("Full screen");
  await page.setViewportSize({ width: 375, height: 812 });
  await mode.selectOption("width");
  await frame.locator("main").evaluate(async (el) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (el.scrollWidth > el.clientWidth + 1)
      throw Error("Fit to width overflow");
  });
  await click("Zoom in");
  await frame.locator("main").evaluate(async (el) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    el.scrollLeft = 40;
    if (!el.scrollLeft) throw Error("Zoom did not enable scrolling");
  });
  await click("Zoom out");
  await mode.selectOption("width");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("Download document"),
  ]);
  assert(download.suggestedFilename().endsWith(kind));
  await page.screenshot({
    path: "docs/screens/" + kind + "-narrow.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByRole("link", { name: "Back to Lessons" }).click();
  console.log(
    kind +
      " passed native scale, A4, landscape, Legal, custom, Letter, fit, zoom, scroll, fullscreen and download",
  );
}
