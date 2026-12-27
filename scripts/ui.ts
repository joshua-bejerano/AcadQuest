import {captureMail} from "./mail.ts";
import { groups } from "../packages/shared/navigation.ts";
import { verifyViewer } from "./viewer.ts";
import { mixedPdf, mixedWord } from "./pageFixtures.ts";
import { client } from "../packages/shared/client.ts";
import ExcelJS from "exceljs";
import { verifyDocuments } from "./documents.ts";
import request from "supertest";
import type { Room } from "../packages/shared/index.ts";
import { chromium } from "playwright";
import { createServer } from "vite";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const mail=captureMail();
const mongo = await MongoMemoryReplSet.create({
  instanceOpts: [{ launchTimeout: 60000 }],
  replSet: { count: 1 },
});
process.env.VITE_ANDROID_DOWNLOAD_URL = "";
process.env.VITE_IOS_DOWNLOAD_URL = "";
process.env.JWT_SECRET = randomUUID();
process.env.MONGO_URI = mongo.getUri();
process.env.WEB_ORIGIN = "http://127.0.0.1:5193";
process.env.VITE_API_URL = "http://127.0.0.1:4193";
const { app, register } = await import("../apps/server/api.ts");
const api = app.listen(4193, "127.0.0.1");
const server = await createServer({
  root: "apps/instructor-web",
  // A running development server can still be serving its own optimized chunks.
  cacheDir: "node_modules/.vite-ui",
  server: { host: "127.0.0.1", port: 5193, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  mkdirSync("docs/screens", { recursive: true });
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(20000);
  const errors: string[] = [];
  page.on("response", (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const email = "teacher@example.org",
    password = randomUUID();
  const setupRoute = "/api/v1/instructor-setup";
  await request(app).post(setupRoute).send({ checkOnly: true }).expect(403);
  await request(app)
    .post(setupRoute)
    .set("Origin", process.env.WEB_ORIGIN)
    .set("X-Forwarded-For", "192.168.1.2")
    .send({ checkOnly: true })
    .expect(403);
  await page.goto(process.env.WEB_ORIGIN);
  await page.getByRole("heading", { name: /Every class/ }).waitFor();
  await page.getByRole("button", { name: "Preview Grades" }).click();
  await page.getByRole("dialog", { name: "Grades" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Sign In", exact: true }).first().click();
  await page.waitForURL(/\/login$/);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  async function navigateTo(name: string) {
    const nav = page.locator(".masthead nav");
    const label = name === "Assessments" ? "All assessments" : name;
    const group = Object.entries(groups).find(([, pages]) =>
      pages.some((item) => item === label),
    )?.[0];
    if (group) {
      const trigger = nav.getByRole("button", { name: group, exact: true });
      assert(
        await nav.evaluate((rail) => {
          const bounds = rail.getBoundingClientRect();
          return Array.from(rail.querySelectorAll(".navItem img")).every(
            (icon) => {
              const image = icon.getBoundingClientRect();
              return (
                image.top >= bounds.top &&
                image.bottom <= bounds.bottom &&
                image.height >= 20
              );
            },
          );
        }),
        "Navigation icons should fit the rail",
      );
      await trigger.click();
      const menu = nav.locator(".navMenu:popover-open");
      await menu.waitFor();
      const box = await menu.evaluate(async (el) => {
        await Promise.all(el.getAnimations().map((a) => a.finished));
        const b = el.getBoundingClientRect();
        return {
          left: b.left,
          right: b.right,
          top: b.top,
          bottom: b.bottom,
          width: innerWidth,
          height: innerHeight,
        };
      });
      assert(
        box.left >= 0 &&
          box.right <= box.width &&
          box.bottom <= box.height &&
          box.top >= 0,
        name + " " + JSON.stringify(box),
      );
    }
    await nav.getByRole("link", { name: label, exact: true }).click();
  }
  const chooseAction = (name: string) =>
    page
      .locator("dialog .confirmActions")
      .getByRole("button", { name, exact: true })
      .click();
  const field = (name: string, value: string) =>
    page.getByLabel(name, { exact: true }).fill(value);
  await page.getByText("Welcome back").waitFor();
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/login.png",
  });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page
        .locator('html[data-theme="' + colorScheme + '"]')
        .waitFor({ state: "attached" });
      assert(
        await page.locator(".authViewport .previewField").evaluate((field) => {
          const rect = field.getBoundingClientRect();
          return (
            rect.left === 0 &&
            rect.width === document.documentElement.clientWidth &&
            rect.height >= innerHeight
          );
        }),
      );
      assert(
        await page
          .locator(".welcome > .publicBar")
          .evaluate(
            (bar) =>
              getComputedStyle(bar).backgroundColor ===
              getComputedStyle(document.querySelector(".entry article")!)
                .backgroundColor,
          ),
      );
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert.equal(
        await page
          .locator(".previewFrame")
          .evaluateAll((frames) =>
            frames.some((el) => getComputedStyle(el).animationName !== "none"),
          ),
        false,
      );
      // Verify hardware dimensions independently of the animated browser window.
      const previews = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll<HTMLElement>(".previewDesktop[inert]"),
          (el) => {
            const body = el.closest<HTMLElement>('[data-layer="display"]')!;
            const display = body.lastElementChild as HTMLElement;
            const assembly = body.parentElement!;
            const scale = new DOMMatrix(getComputedStyle(el).transform);
            const last = el.querySelector<HTMLElement>(".analytics > small")!;
            const nav = el.querySelector("nav")!;
            return {
              width: el.offsetWidth * scale.a,
              height: el.offsetHeight * scale.d,
              uniform: scale.a === scale.d,
              fits:
                last.offsetTop + last.offsetHeight <= el.offsetHeight &&
                nav.scrollWidth <= nav.clientWidth,
              screen: [display.offsetWidth, display.offsetHeight],
              bezel: [
                display.offsetLeft,
                display.offsetTop,
                body.offsetWidth - display.offsetLeft - display.offsetWidth,
              ],
              chin:
                body.offsetHeight -
                display.offsetHeight -
                2 * display.offsetTop,
              proportions: assembly.offsetWidth / assembly.offsetHeight,
            };
          },
        ),
      );
      assert.equal(previews.length, 1);
      for (const preview of previews) {
        assert.deepEqual(preview.screen, [640, 360]);
        assert(preview.uniform && preview.fits);
        assert(Math.abs(preview.width - preview.screen[0]) < 0.01);
        assert(Math.abs(preview.height - preview.screen[1]) < 0.01);
        assert.deepEqual(preview.bezel, [28, 28, 28]);
        assert.equal(preview.chin, 66);
        assert(Math.abs(696 / preview.proportions - (696 * 516) / 650) <= 0.5);
      }
      await page.screenshot({
        path: "docs/screens/auth-" + colorScheme + "-" + width + ".png",
        fullPage: true,
      });
    }
  }
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  await field("Email", "draft@example.org");
  await click("Forgot password?");
  await page.getByRole("dialog", { name: "Password help" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await click("Switch to dark mode");
  assert.equal(
    await page.getByLabel("Email", { exact: true }).inputValue(),
    "draft@example.org",
  );
  await page.reload();
  await page.locator('html[data-theme="dark"]').waitFor({ state: "attached" });
  await click("Switch to light mode");
  await page.locator('html[data-theme="light"]').waitFor({ state: "attached" });
  const demo = page.locator(".authBackdrop .previewStage");
  await page.locator('.authBackdrop [data-visible="true"]').waitFor();
  assert.equal(
    await demo.locator(".brand img").getAttribute("src"),
    await page.locator('link[rel="icon"]').getAttribute("href"),
  );
  assert.equal(
    await demo
      .locator("img:not(.cover, .navArt, .art, .brand img), video, iframe")
      .count(),
    0,
  );
  assert.equal(await demo.locator('[data-layer="phone"]').count(), 0);
  assert.equal(await demo.getByText("Safari", { exact: true }).count(), 1);
  assert.equal(
    await page
      .locator(".mobilePromo button:disabled")
      .getByText("Coming Soon")
      .count(),
    2,
  );
  assert.equal(
    await demo.locator(".previewDesktop[inert] nav .navItem").count(),
    5,
  );
  assert.equal(
    await demo.locator(".previewDesktop h1").innerText(),
    "Analytics",
  );
  const promo = page.locator(".mobilePromo .previewStage");
  assert.equal(await promo.locator(".previewDesktop").count(), 0);
  assert.equal(await promo.getByText("Question 3 of 5").count(), 1);
  assert.equal(await demo.getByText("Question 3 of 5").count(), 0);
  const phoneLayers = promo.locator('[data-layer="phone"]');
  assert(await phoneLayers.count());
  await page.evaluate(() => document.fonts.ready);
  // Compare the animated properties directly. GPU antialiasing can vary
  // slightly between screenshots of the same projected edge.
  const seek = (ms: number, stage = demo) =>
    stage.evaluate((el, time) => {
      const timelines = el.getAnimations({ subtree: true });
      for (const animation of timelines) {
        animation.pause();
        animation.currentTime = time;
      }
      return Array.from(el.querySelectorAll(".previewFrame"), (layer) => {
        const { transform, opacity } = getComputedStyle(layer);
        return { transform, opacity };
      });
    }, ms);
  const opening = await seek(0);
  assert(opening.length > 0);
  for (const time of [4500, 6500, 9300, 11500, 13200, 14800, 18100]) {
    assert.notDeepEqual(await seek(time), opening);
    await demo.screenshot({ path: "docs/screens/scene-" + time + ".png" });
  }
  assert.deepEqual(
    await seek(0),
    opening,
    "Returning to the top restores the opening frame",
  );
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [961, 650],
    [1280, 850],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    const poses = [];
    for (const time of [0, 4900, 6850, 12400, 17450, 20900, 24000]) {
      await seek(time);
      poses.push(
        await demo.evaluate((stage) => {
          const preview = stage.querySelector(".previewDesktop")!;
          const panel = preview.closest(
            '[data-layer="display"]',
          )!.parentElement!;
          const browser = preview.closest(".previewFrame")!;
          const auth = stage.closest(".authViewport")!;
          const form = auth.querySelector(".entry")!.getBoundingClientRect();
          const header = document
            .querySelector(".welcome > .publicBar")!
            .getBoundingClientRect();
          const frame = stage.getBoundingClientRect();
          const rect = panel.getBoundingClientRect();
          return {
            fits:
              rect.width > 0 &&
              rect.left >= frame.left &&
              rect.top >= header.bottom &&
              rect.right <= frame.right &&
              rect.bottom <= frame.bottom &&
              (rect.bottom <= form.top || rect.right <= form.left),
            browser: getComputedStyle(browser).transform,
            panel: getComputedStyle(panel).transform,
            scroll: getComputedStyle(preview.querySelector(".previewFrame")!)
              .transform,
          };
        }),
      );
    }
    assert(
      poses.every((pose) => pose.fits),
      "Device overlaps form or header at " + width,
    );
    assert.notEqual(poses[0].panel, poses[1].panel);
    assert.notEqual(poses[0].scroll, poses[1].scroll);
    assert.notEqual(poses[0].browser, poses[1].browser);
    for (const time of [0, 4350, 6375, 9450, 13125, 15300]) {
      await seek(time, promo);
      assert(
        await phoneLayers.evaluateAll((layers) =>
          layers.every((layer) => {
            const frame = layer
              .closest(".previewStage")!
              .getBoundingClientRect();
            const rect = layer.getBoundingClientRect();
            return (
              rect.width > 0 &&
              rect.left >= frame.left &&
              rect.right <= frame.right &&
              rect.top >= frame.top &&
              rect.bottom <= frame.bottom
            );
          }),
        ),
        "iPhone clipped at " + width + " and " + time + "ms",
      );
    }
    assert.deepEqual(poses[0], poses.at(-1));
  }
  await page.evaluate(() => window.scrollTo({ top: 180, behavior: "instant" }));
  await page.waitForFunction(
    () =>
      Number(
        document
          .querySelector<HTMLElement>(".authBackdrop .previewStage")
          ?.style.getPropertyValue("--depth"),
      ) > 0,
  );
  const scrollPose = () =>
    demo.evaluate((stage) => {
      const device = stage.querySelector(
        '[data-layer="display"]',
      )!.parentElement!;
      const backdrop = stage.querySelector(".previewField .previewFrame")!;
      return [device, backdrop].map((el) => getComputedStyle(el).transform);
    });
  const paused = await scrollPose();
  await page.waitForTimeout(150);
  assert.deepEqual(await scrollPose(), paused);
  await page.evaluate(() => window.scrollTo(0, 330));
  await page.waitForFunction(
    () =>
      Number(
        document
          .querySelector<HTMLElement>(".authBackdrop .previewStage")
          ?.style.getPropertyValue("--depth"),
      ) > 0.3,
  );
  const advanced = await scrollPose();
  assert(advanced.every((pose, index) => pose !== paused[index]));
  await page.evaluate(() => window.scrollTo(0, 180));
  await page.waitForFunction(
    () =>
      Number(
        document
          .querySelector<HTMLElement>(".authBackdrop .previewStage")
          ?.style.getPropertyValue("--depth"),
      ) < 0.3,
  );
  assert.deepEqual(await scrollPose(), paused);
  await promo.scrollIntoViewIfNeeded();
  assert.equal(
    (await page.locator(".welcome > .publicBar").boundingBox())?.y,
    0,
  );
  await page.locator('.mobilePromo [data-visible="true"]').waitFor();
  await page.locator('.authBackdrop [data-visible="false"]').waitFor();
  await page.waitForFunction(
    () =>
      Number(
        document
          .querySelector<HTMLElement>(".mobilePromo .previewStage")
          ?.style.getPropertyValue("--depth"),
      ) > 0,
  );
  const start = await seek(0, promo);
  const quizState = (label: string) =>
    promo
      .getByText(label, { exact: true })
      .first()
      .evaluate((el) => {
        let visible = true;
        for (let node: Element | null = el; node; node = node.parentElement) {
          if (Number(getComputedStyle(node).opacity) === 0) visible = false;
        }
        return visible;
      });
  assert(await quizState("2 answers saved"));
  await seek(5000, promo);
  assert(await quizState("Saving…"));
  await seek(6000, promo);
  assert(await quizState("3 answers saved"));
  await seek(12000, promo);
  assert(await quizState("Question 4 of 5"));
  await seek(15600, promo);
  assert(await quizState("Question 3 of 5"));
  assert(await quizState("3 answers saved"));
  assert.deepEqual(await seek(0, promo), start);
  await demo.scrollIntoViewIfNeeded();
  await field("Email", "incomplete");
  await click("Sign In");
  await page.getByText("Enter a valid email address.").waitFor();
  await page.getByText("Enter your password.").waitFor();
  await click("Create instructor account");
  assert.equal(
    await page.getByLabel("Email", { exact: true }).inputValue(),
    "",
  );
  await field("Full name", "Alex Santos");
  await field("Email", email);
  await field("Password", password);
  await click("Create account");
  await page.getByRole("heading",{name:"Check your email"}).waitFor();
  assert(await page.getByRole("button",{name:/Resend in/}).isDisabled());
  const verification=await page.context().newPage();
  await verification.goto(mail.link(email).href);
  await verification.getByRole("heading",{name:"Email verified"}).waitFor();
  assert.equal(new URL(verification.url()).hash,"");
  await verification.goto(mail.link(email).href);
  await verification.reload();
  await verification.getByRole("heading",{name:/Invalid or already used/}).waitFor();
  await verification.close();
  await click("Back to sign in");
  await field("Email",email);
  await field("Password",password);
  await click("Sign In");
  await page
    .getByRole("button", { name: "Create Class", exact: true })
    .waitFor();
  await request(app)
    .post(setupRoute)
    .set("Origin", process.env.WEB_ORIGIN)
    .send({ name: "Extra", email: "extra@example.org", password })
    .expect(409);
  const toggleNav = async () => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().endsWith("/api/v1/navigation") &&
          r.request().method() === "POST",
      ),
      page.getByTitle("Toggle compact navigation").click(),
    ]);
    assert.equal(response.status(), 200);
  };
  await toggleNav();
  await page.locator(".shell.compact").waitFor();
  await navigateTo("Settings");
  await page.locator(".shell.compact").waitFor();
  await page.reload();
  await page.locator(".shell.compact").waitFor();
  await click("Sign out");
  await page.getByText("Welcome back").waitFor();
  await field("Email", email);
  await field("Password", password);
  await click("Sign In");
  await page.locator(".shell.compact").waitFor();
  await toggleNav();
  await page.reload();
  await page.locator(".shell:not(.compact)").waitFor();
  console.log("Navigation survived routes, reload and sign-out");
  await click("Create Class");
  await page.getByRole("dialog").waitFor();
  const desktop = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 480 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.locator('html[data-theme="dark"]').waitFor({ state: "attached" });
  const closeButton = page.getByRole("button", { name: "Close", exact: true });
  await closeButton.hover();
  await page.mouse.down();
  assert.equal(
    await closeButton.evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await page.getByRole("dialog").locator("h2").first().hover();
  await page.mouse.up();
  assert(
    await page.getByRole("dialog").evaluate((dialog) => {
      const header = dialog.querySelector(".spread")!.getBoundingClientRect();
      const actions = dialog
        .querySelector(".formActions")!
        .getBoundingClientRect();
      const frame = dialog.getBoundingClientRect();
      return (
        dialog.scrollWidth <= dialog.clientWidth &&
        header.top >= frame.top &&
        actions.top > header.bottom &&
        actions.bottom <= frame.bottom
      );
    }),
    "Dialog controls should stay in view on a short screen",
  );
  await page.setViewportSize(desktop);
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  // Shift-tab from the close button must stay in the dialog and show a focus indicator.
  await page.getByRole("button", { name: "Close", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  assert(
    await page.evaluate(() => {
      const active = document.activeElement;
      return (
        active instanceof HTMLButtonElement &&
        !!active.closest("dialog") &&
        active.matches(":focus-visible") &&
        getComputedStyle(active).outlineStyle !== "none"
      );
    }),
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label"),
    ),
    "Close",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(
    await page.evaluate(() => document.activeElement?.textContent?.trim()),
    "Create Class",
  );
  await click("Create Class");
  await click("Create classroom");
  await page.getByText("Classroom name is required.").waitFor();
  await field("Name", "Applied Mathematics · A");
  await field("Section", "A");
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/create-class.png",
  });
  await click("Create classroom");
  await page.locator(".classroomShare").first().waitFor();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.locator(".classroomShare").first().click();
  await click("Copy Code");
  await page.getByText("Code copied.").waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copied, /^[0-9a-f]{12}$/);
  await page.reload();
  await page.locator(".classroomShare").first().click();
  await page.getByText(copied, { exact: true }).waitFor();
  await page.evaluate(
    `Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("Permission denied")}}})`,
  );
  await click("Copy Code");
  await page.getByText("Select the code to copy it manually.").waitFor();
  assert.equal(await page.getByText("Code copied").count(), 0);
  await page.keyboard.press("Escape");
  await navigateTo("Dashboard");
  await click("Add Lesson");
  await field("Title", "Probability");
  await field("Lesson description", "Sample space");
  const pdf = {
    name: "guide.pdf",
    mimeType: "application/pdf",
    buffer: mixedPdf(),
  };
  await page
    .getByLabel("Lesson document")
    .setInputFiles({ ...pdf, name: "malformed.exe" });
  assert(await page.getByRole("button", { name: "Save draft" }).isDisabled());
  await page.locator(".dropzone").evaluate((el) => {
    const dataTransfer = new DataTransfer();
    for (const name of ["first.pdf", "second.pdf"])
      dataTransfer.items.add(
        new File(["test"], name, { type: "application/pdf" }),
      );
    el.dispatchEvent(
      new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }),
    );
  });
  await page.getByText("Choose one file at a time.").first().waitFor();
  await page.getByLabel("Lesson document").setInputFiles(pdf);
  await field("Opens", "2027-04-01T09:30");
  await field("Closes", "2027-04-01T08:30");
  await page
    .getByText("Closing time must be later than opening time.")
    .waitFor();
  assert(await page.getByRole("button", { name: "Save draft" }).isDisabled());
  await field("Closes", "2027-04-03T08:30");
  await click("Save draft");
  await page.getByText("Draft saved").waitFor();
  await page.reload();
  await page.getByText("Draft saved").waitFor();
  assert.equal(
    await page.getByLabel("Title", { exact: true }).inputValue(),
    "Probability",
  );
  await page.getByText("guide.pdf", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Opens").inputValue(), "2027-04-01T09:30");
  await click("Preview");
  await page.getByText("Sample space").waitFor();
  await click("Publish lesson");
  await page.waitForURL(/\/lessons\?/);
  await page.getByText("Probability", { exact: true }).click();
  await verifyViewer(page, "pdf");
  await click("New lesson");
  await field("Title", "Word pages");
  await field("Lesson description", "A document with mixed page sizes.");
  await page.getByLabel("Lesson document").setInputFiles({
    name: "paper.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await mixedWord(),
  });
  await click("Publish lesson");
  await page.waitForURL(/\/lessons\?/);
  await page.getByText("Word pages", { exact: true }).click();
  await verifyViewer(page, "docx");
  await navigateTo("Question Banks");
  const questions = Array.from(
    { length: 12 },
    (_, i) =>
      "What is " + (i + 2) + " plus one?\nA. " + (i + 3) + "\nB. 0\nANSWER: A",
  ).join("\n\n");
  async function importBank(name: string, ext: string, template: string) {
    await click("New bank");
    await field("Bank name", name);
    await click("Create bank");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page
      .getByLabel("Question bank", { exact: true })
      .locator("option:checked")
      .filter({ hasText: name })
      .waitFor({ state: "attached" });
    await click("Import");
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      click(template + " template"),
    ]);
    assert(file.suggestedFilename().endsWith("." + ext));
    const input = page.getByLabel("Question file");
    if (ext === "txt")
      await input.setInputFiles({
        name: "test.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(questions),
      });
    else {
      let bytes = await (
        await import("node:fs/promises")
      ).readFile(await file.path());
      if (ext === "xlsx") {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(Uint8Array.from(bytes).buffer);
        workbook.getWorksheet("Questions")!.getRow(2).values = [
          "MCQ",
          "What is 2 times 8?",
          16,
          24,
          "",
          "",
          "A",
          1,
        ];
        bytes = Buffer.from(await workbook.xlsx.writeBuffer());
      }
      await input.setInputFiles({
        name: "examples." + ext,
        mimeType: "application/octet-stream",
        buffer: bytes,
      });
    }
    await page.getByText(/of \d+ valid/).waitFor();
    await click("Confirm import");
    await page.getByText("Questions imported.").waitFor();
    await page.locator(".bankTable tbody tr").first().waitFor();
  }
  await importBank("Arithmetic", "txt", "Aiken");
  await click("Next questions");
  await page.getByText(/Page 2 of 2/).waitFor();
  const bankRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("banks/questions") && url.searchParams.get("q"))
      bankRequests.push(url.searchParams.get("q")!);
  });
  await field("Search question bank", "1");
  await page.getByText("Type at least 2 characters").waitFor();
  await field("Search question bank", "12 p");
  await field("Search question bank", "12 plus");
  await page.getByText("Searching…").waitFor();
  const options = page.locator(".searchSuggestions [role=option]");
  await options.first().waitFor();
  assert.equal(await options.count(), 1);
  await page.getByText(/Page 2 of 2/).waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowDown");
  await options.first().waitFor();
  assert.deepEqual(bankRequests, ["12 plus"]);
  await options.first().click();
  await page.getByText(/1 question · Page/).waitFor();
  await click("All questions");
  await page.getByText(/12 questions · Page/).waitFor();
  // Delay a response until the input changes. The cancelled request must
  // never overwrite the result of the next search.
  const delayed = /banks\/questions\?.*q=delayed/;
  await page.route(
    delayed,
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 900));
      await route.fulfill({ json: { rows: [] } });
    },
    { times: 1 },
  );
  const started = page.waitForRequest(delayed);
  const cancelled = page.waitForEvent("requestfailed", (request) =>
    delayed.test(request.url()),
  );
  await field("Search question bank", "delayed");
  await started;
  await field("Search question bank", "plus");
  await cancelled;
  await options.first().waitFor();
  assert.equal(await options.count(), 8);
  await page.route(
    /banks\/questions\?.*q=interrupted/,
    (route) => route.fulfill({ body: "" }),
    { times: 1 },
  );
  await field("Search question bank", "interrupted");
  await page.getByText("Search unavailable. Try again.").waitFor();
  await page.getByText(/12 questions · Page/).waitFor();
  await page.keyboard.press("Escape");
  await importBank("Geometry", "xml", "Moodle XML");
  await importBank("Review", "xlsx", "Excel");
  await page.reload();
  await page.locator(".bankTable tbody tr").first().waitFor();
  await click("Add question");
  await field("Topic (optional)", "Counting");
  await field("Question", "How many sides on a square?");
  await field("Choice 1", "Four");
  await field("Choice 2", "Five");
  await page.getByLabel("Correct answer 1", { exact: true }).check();
  await click("Save question");
  await click("Edit How many sides on a square?");
  const editQuestion = page.getByRole("dialog", { name: "Edit question" });
  await editQuestion.waitFor();
  const prompt = editQuestion.getByRole("textbox", {
    name: "Question",
    exact: true,
  });
  assert.equal(await prompt.inputValue(), "How many sides on a square?");
  await prompt.fill("How many sides does a square have?");
  await click("Save question");
  await page
    .getByText("How many sides does a square have?", { exact: true })
    .click();
  await page.getByText("Four", { exact: true }).waitFor();
  await click("Delete How many sides does a square have?");
  const deleteDialog = page.getByRole("dialog");
  await deleteDialog.waitFor();
  assert.equal(await deleteDialog.locator(".confirmNote.danger").count(), 1);
  assert.equal(
    await deleteDialog
      .getByRole("button", { name: "Delete" })
      .getAttribute("class"),
    "primary danger",
  );
  assert.equal(
    await page.evaluate(() => document.activeElement?.textContent?.trim()),
    "Cancel",
  );
  await deleteDialog.getByRole("button", { name: "Cancel" }).click();
  await page
    .getByText("How many sides does a square have?", { exact: true })
    .waitFor();
  await click("Delete How many sides does a square have?");
  await chooseAction("Delete");
  await page
    .getByText("How many sides does a square have?", { exact: true })
    .waitFor({ state: "hidden" });
  console.log(
    "All bank formats imported, searched and paged. Manual creation, editing and deletion passed",
  );
  await navigateTo("Dashboard");
  await click("Create Assessment");
  await click("Continue");
  await page.getByText("Enter assessment title.").waitFor();
  await field("Assessment title", "Practice");
  await click("Continue");
  await field("Question", "What is 1 + 1?");
  await field("Choice 1", "2");
  await field("Choice 2", "3");
  await click("Continue");
  await page.getByText("Select a correct answer before continuing.").waitFor();
  await page.getByLabel("Correct answer 1", { exact: true }).check();
  await click("Continue");
  await click("Continue");
  await click("Publish quiz");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.waitForURL(/\/assessments\?/);
  // Exercise populated views using only the isolated test API.
  const teacher = (
    await request(app)
      .post("/api/v1/login")
      .send({ email, password })
      .expect(200)
  ).body;
  const read = async (): Promise<Room> =>
    (
      await request(app)
        .get("/api/v1/rooms")
        .set("Authorization", "Bearer " + teacher.token)
        .expect(200)
    ).body[0];
  const room = await read();
  const send = (
    user: { token: string },
    op: string,
    data: object,
    scope = room.id,
  ) =>
    request(app)
      .post("/api/v1/rooms/" + scope + "/" + op)
      .set("Authorization", "Bearer " + user.token)
      .send(data)
      .expect(200);
  for (const title of ["Probability journal", "Lab report", "Group project"])
    await send(teacher, "activity", { title });
  for (const title of [
    "Midterm Examination",
    "Statistics Quiz",
    "Final Examination",
    "Sample Spaces",
    "Review Quiz",
  ])
    await send(teacher, "quiz", {
      title,
      seconds: 1200,
      minutes: 1440,
      pass: 50,
      questions: room.quizzes[0].questions,
    });
  const tasks = (await read()).tasks;
  assert.equal(room.code, copied);
  function phone() {
    let refresh = "";
    return client(process.env.VITE_API_URL!, {
      get: async () => refresh,
      set: async (value) => {
        refresh = value;
      },
    });
  }
  const instructor = phone(),
    learner = phone();
  await instructor.login({ email, password });
  const course = "rooms/" + room.id + "/";
  for (const name of ["Sam", "Eli", "Jo"]) {
    const student = {
      name,
      email: name.toLowerCase() + "@example.org",
      password: randomUUID(),
    };
    await register(student);
    const u = (
      await request(app).post("/api/v1/login").send(student).expect(200)
    ).body;
    if (name === "Sam") {
      await learner.login(student);
      await learner.call("rooms/" + copied + "/join", {});
      await instructor.call(course + "approveStudent", { id: u.id });
    } else {
      await send(u, "join", {}, copied);
      await send(teacher, "approveStudent", { id: u.id });
    }
    for (const task of tasks)
      await send(u, "turnIn", { id: task.id, text: "Submitted work" });
    const id = room.quizzes[0].id;
    await send(u, "start", { id });
    await send(u, "answer", { id, version: 0, question: 0, choice: 0 });
    await send(u, "submit", { id, version: 1 });
  }
  await send(teacher, "close", { id: room.quizzes[0].id });
  await send(teacher, "finalize", { id: room.quizzes[0].id });
  await page.reload();
  await page.locator(".classroomShare").first().waitFor();
  // Use the same class and three approved learners across web and mobile.
  await navigateTo("Attendance");
  await click("Add class time");
  const group = (name: string) =>
    page.getByRole("group", { name, exact: true });
  await click("Manage schedule");
  const schedule = page.getByRole("dialog", { name: "Weekly schedule" });
  await schedule.getByRole("button", { name: "Add class time" }).click();
  await schedule
    .getByText("This time overlaps another session for this class.")
    .waitFor();
  await page.keyboard.press("Escape");
  await group("Attendance for Sam").getByText("Late").click();
  await page.getByLabel(/Scheduled session/).selectOption({ index: 1 });
  await chooseAction("Cancel");
  await group("Bulk marking").getByText("Present").click();
  assert.equal(
    await group("Attendance for Sam")
      .getByText("Late")
      .getAttribute("aria-pressed"),
    "true",
  );
  await click("Records & exports");
  await chooseAction("Cancel");
  await click("Review attendance");
  await click("Save attendance");
  await page
    .getByText(/^Saved ·/)
    .first()
    .waitFor();
  await click("Records & exports");
  await page.setViewportSize({ width: 320, height: 680 });
  await field("Date", "2000-01-01");
  await click("Clear filters");
  await page.getByRole("button", { name: "View & edit" }).waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1280, height: 850 });
  await click("View & edit");
  await group("Attendance for Eli").getByText("Absent").click();
  await group("Attendance for Jo").getByText("Excused").click();
  await click("Review attendance");
  await click("Update attendance");
  await page
    .getByText(/^Saved ·/)
    .first()
    .waitFor();
  const updated = (await instructor.rooms()).find((x) => x.id === room.id)!;
  assert.equal(updated.attendance?.length, 1);
  assert.deepEqual(updated.attendance![0].marks.map((m) => m.status).sort(), [
    "Absent",
    "Excused",
    "Late",
  ]);
  await click("Records & exports");
  for (const label of ["PDF", "Excel (.xlsx)"]) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      click(label),
    ]);
    assert.equal(await file.failure(), null);
    assert(
      file.suggestedFilename().endsWith(label === "PDF" ? ".pdf" : ".xlsx"),
    );
  }
  await click("Take attendance");
  for (const width of [375, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of [
      "Dashboard",
      "Analytics",
      "Classes",
      "Lessons",
      "Assessments",
      "Question Banks",
      "Activities",
      "Students",
      "Attendance",
      "Grades",
      "Rewards",
      "Settings",
    ]) {
      await navigateTo(name);
      await page.locator(".workspace main").waitFor();
      if (name === "Question Banks") {
        await page.locator(".bankTable tbody tr").first().waitFor();
        if (width === 375 || width === 1440)
          await page.screenshot({
            animations: "disabled",
            path: "docs/screens/banks-" + width + ".png",
          });
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + width,
      );
      if (
        width === 1440 &&
        !["Dashboard", "Assessments", "Question Banks"].includes(name)
      )
        await page.screenshot({
          animations: "disabled",
          path: "docs/screens/" + name.toLowerCase() + ".png",
        });
      if (name === "Dashboard")
        await page.getByText("Quick Actions", { exact: true }).waitFor();
      if (name === "Dashboard" && [375, 768, 1440].includes(width))
        await page.screenshot({
          animations: "disabled",
          path: "docs/screens/dashboard-" + width + ".png",
        });
      if (name === "Assessments" && width === 1440)
        await page.screenshot({
          animations: "disabled",
          path: "docs/screens/assessments.png",
        });
      if (name === "Assessments")
        await page.getByText("Practice", { exact: false }).first().waitFor();
    }
  }
  for (const label of ["Exams", "Quizzes"]) {
    await navigateTo(label);
    await page
      .getByRole("heading", { name: label, exact: true })
      .first()
      .waitFor();
    assert.equal(
      await page.locator(".shell nav [data-active]").innerText(),
      "Assessments",
    );
    assert.equal(
      await page.locator(".shell nav .navMenu [aria-current=page]").innerText(),
      label,
    );
  }
  await navigateTo("Assessments");
  await click("Next");
  await page.getByText("Review Quiz", { exact: true }).waitFor();
  await click("Finalized");
  await click("Results");
  await page.getByText("3 attempts").waitFor();
  // A running API can predate the record IDs added to dashboard responses.
  await page.route(
    /\/analytics\/dashboard\b/,
    async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      const base = { room: room.id, time: Date.now() };
      data.recent = [
        { ...base, title: "Legacy submission", tab: "Activities" },
        { ...base, title: "Unknown activity", section: "Unknown" },
        {
          ...base,
          title: "Current quiz",
          section: "Assessments",
          id: room.quizzes[0].id,
        },
      ];
      await route.fulfill({ response, json: data });
    },
    { times: 1 },
  );
  await navigateTo("Dashboard");
  const shortcuts = page.locator(".dashboardLinks");
  await shortcuts.getByRole("link", { name: "Analytics" }).click();
  await page.getByRole("heading", { name: "Analytics", exact: true }).waitFor();
  for (const [title, url] of [
    ["Legacy submission", "/activities?class=" + room.id],
    ["Unknown activity", "/classes/" + room.id],
    [
      "Current quiz",
      "/assessments/" + room.quizzes[0].id + "/results?class=" + room.id,
    ],
  ]) {
    const link = page.getByRole("link", { name: new RegExp(title) });
    assert.equal(await link.getAttribute("href"), url);
  }
  await navigateTo("Dashboard");
  await page.locator(".dashboardLinks").waitFor();
  const beforeSearch = page.url();
  await field("Search", "absent-term-12345");
  await page.getByText("No matches. Try another search.").waitFor();
  await field("Search", "Probability");
  await options.filter({ hasText: "Probability journal" }).waitFor();
  assert.equal(page.url(), beforeSearch);
  assert(await page.getByText("Quick Actions", { exact: true }).isVisible());
  await page.keyboard.press("Escape");
  await field("Search", "attendance");
  await options.first().click();
  await page.waitForURL(/attendance.*target=/);
  await page
    .getByText(/^Saved ·/)
    .first()
    .waitFor();
  await navigateTo("Dashboard");
  await field("Search", "Review Quiz");
  await options.first().waitFor();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForURL(/assessments\/[^/]+\/results/);
  await navigateTo("Dashboard");
  await page.locator('button[title="Notifications"]').click();
  await page
    .getByRole("dialog")
    .getByText(/Probability journal/)
    .first()
    .click();
  await page.waitForURL(/activities\/[^/]+\/submissions.*student=/);
  await page.locator(".submissionReview[data-target=true]").waitFor();
  await click("Grade submission");
  await page.locator("input[name=grade]").first().fill("92");
  await page.locator("textarea[name=feedback]").first().fill("Well reasoned");
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/grading.png",
  });
  await click("Save grade");
  await page.getByText("Well reasoned").first().waitFor();
  await navigateTo("Classes");
  await page.locator(".classLink").first().waitFor();
  for (const view of ["Grid", "List"]) {
    await click(view);
    await page
      .locator(view === "Grid" ? ".listings" : ".table")
      .first()
      .waitFor();
    assert.equal(await page.locator(".classLink img").count(), 0);
    assert.deepEqual(
      await page.locator(".classLink .subjectCover").allTextContents(),
      ["AM"],
    );
  }
  await click("Grid");
  await page.locator(".classLink").first().click();
  await page.getByText("Class overview").waitFor();
  assert.equal(
    await page.locator(".detailHero .subjectCover").textContent(),
    "AM",
  );
  await click("Edit classroom");
  assert.equal(
    await page.getByLabel("Name", { exact: true }).inputValue(),
    "Applied Mathematics · A",
  );
  await page.getByLabel("Semester", { exact: true }).selectOption("First");
  await page.keyboard.press("Escape");
  await chooseAction("Cancel");
  assert.equal(
    await page.getByLabel("Semester", { exact: true }).inputValue(),
    "First",
  );
  await click("Save changes");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/classroom.png",
  });
  await navigateTo("Students");
  await click("Enrolled");
  await page.getByRole("row").nth(1).waitFor();
  await page.locator("thead button").first().click();
  await page.locator('th[aria-sort="ascending"]').waitFor();
  await page.locator("thead button").first().click();
  await page.locator('th[aria-sort="descending"]').waitFor();
  await navigateTo("Rewards");
  await click("New reward");
  await field("Title", "Extra reading time");
  await field("Cost", "0");
  await click("Offer reward");
  await page.getByText("Enter a whole number from 1 to 100,000.").waitFor();
  await field("Cost", "1");
  await click("Offer reward");
  await page.getByText("Extra reading time").waitFor();
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/rewards.png",
  });
  await click("Edit reward");
  assert.equal(
    await page.getByLabel("Cost", { exact: true }).inputValue(),
    "1",
  );
  await field("Cost", "2");
  await click("Save changes");
  await page.getByText("2 merit points", { exact: true }).waitFor();
  await click("Requests and vouchers");
  await page.getByText("No requests").waitFor();
  await page.locator('button[title="Notifications"]').click();
  await page.getByRole("dialog").waitFor();
  await click("Close");
  await navigateTo("Settings");
  await field("Full name", "   ");
  await click("Save changes");
  await page
    .getByText("Enter your full name (up to 100 characters).")
    .waitFor();
  await click("Cancel");
  await chooseAction("Discard");
  assert.equal(await page.getByLabel("Full name").inputValue(), "Alex Santos");
  await field("Full name", "Alex Santos Updated");
  await click("Save changes");
  await page.getByText("Saved", { exact: true }).waitFor();
  await page.reload();
  await page.getByLabel("Full name").waitFor();
  assert.equal(
    await page.getByLabel("Full name").inputValue(),
    "Alex Santos Updated",
  );
  const draft = {
    id: randomUUID(),
    kind: "quiz",
    room: room.id,
    title: "Saved quiz",
    questions: room.quizzes[0].questions,
    version: 0,
  };
  const bearer = "Bearer " + teacher.token;
  for (const status of [200, 400])
    await request(app)
      .post("/api/v1/editor")
      .set("Authorization", bearer)
      .send(draft)
      .expect(status);
  await page.goto(
    process.env.WEB_ORIGIN +
      "/assessments/" +
      draft.id +
      "/edit?class=" +
      room.id,
  );
  await click("Questions");
  await page.getByText("Import Questions", { exact: true }).click();
  const download = page.waitForEvent("download");
  await click("Download Excel Template");
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await (await download).path());
  assert.deepEqual(
    book.worksheets.map((x) => x.name),
    ["Instructions", "Questions", "Examples"],
  );
  for (let i = 0; i < 50; i++)
    book.getWorksheet("Questions")!.getRow(i + 2).values = [
      "MCQ",
      "Practice question " + i,
      "One",
      "Two",
      "",
      "",
      "A",
      1,
    ];
  await page.getByLabel("Import mode").selectOption("replace");
  await page.getByLabel("Upload Excel File").setInputFiles({
    name: "Midterm.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(await book.xlsx.writeBuffer()),
  });
  await page.getByText(/50 detected · 50 valid/).waitFor();
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/import.png",
  });
  await click("Confirm Import");
  await Promise.all([page.waitForEvent("load"), chooseAction("Replace")]);
  await page.reload();
  await click("Questions");
  assert.equal(await page.getByLabel("Question", { exact: true }).count(), 50);
  await click("Choose from banks");
  await page.getByLabel(/Geometry \(/).check();
  await page.getByLabel("Select What is 10 plus one?", { exact: true }).check();
  await page.getByRole("spinbutton", { name: "Multiple choice" }).fill("2");
  await page.getByRole("spinbutton", { name: "True or false" }).fill("1");
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/bank-selection.png",
  });
  await click("Add to assessment");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await page.getByLabel("Question", { exact: true }).count(), 54);
  page.once("dialog", (d) => d.accept());
  await page.reload();
  const imported = (await instructor.call("workspace")).drafts.find(
    (x: { id: string }) => x.id === draft.id,
  );
  assert.equal(imported.questions.length, 50);
  const retainedId = randomUUID();
  await instructor.call("editor", {
    ...imported,
    id: retainedId,
    title: "Next exam draft",
    version: 0,
  });
  await instructor.call("editor", {
    ...imported,
    publish: true,
    seconds: "600",
    minutes: "60",
    pass: "50",
    term: "Midterm",
    type: "Exam",
  });
  const id = draft.id;
  await learner.call(course + "start", { id });
  for (let i = 0; i < 50; i++)
    await learner.call(course + "answer", {
      id,
      question: i,
      choice: i < 41 ? 0 : 1,
      version: i,
    });
  await learner.call(course + "submit", { id, version: 50 });
  await instructor.call(course + "close", { id });
  await instructor.call(course + "finalize", { id });
  const graded = await read();
  assert.equal(graded.attempts.find((a) => a.quiz === id)?.score, 41);
  assert.equal(
    graded.ledger.filter((x) => x.ref === id && x.amount === 1).length,
    1,
  );
  assert.deepEqual(graded, (await instructor.rooms())[0]);
  await navigateTo("Analytics");
  await page.getByText("95.5%", { exact: true }).first().waitFor();
  await page.getByLabel("Term", { exact: true }).selectOption("Midterm");
  await page.getByText("82%", { exact: true }).first().waitFor();
  await page.reload();
  await page.getByText("82%", { exact: true }).first().waitFor();
  await page.getByLabel("Term", { exact: true }).selectOption("");
  await page.locator(".recharts-line-dot").first().waitFor();
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/analytics.png",
    fullPage: true,
  });
  // Choose a new class for dashboard actions independently of analytics filters.
  const extra = await instructor.call("rooms", { name: "Computer Science" });
  await page.reload();
  await page.getByLabel("Analytics classroom").selectOption(extra.id);
  await navigateTo("Dashboard");
  await page.getByLabel("Classroom", { exact: true }).selectOption(extra.id);
  await page.waitForURL((url) => url.searchParams.get("class") === extra.id);
  await click("Create Activity");
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Computer Science", { exact: true }).waitFor();
  await field("Title", "Weekly reflection");
  await field("Instructions", "Explain your approach. ".repeat(40));
  await field(
    "Grading criteria",
    "Show your calculations and explain each step.",
  );
  await field("Submission deadline", "2027-10-12T09:30");
  await field("Opens", "2027-10-01T08:00");
  await field("Closes", "2027-10-20T17:00");
  await dialog.getByLabel("Attachment").setInputFiles(pdf);
  await dialog.getByLabel("Academic term").selectOption("Final");
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/access-schedule.png",
  });
  await dialog.getByText("guide.pdf", { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/activity-attachment.png",
  });
  await click("Assign activity");
  await dialog.waitFor({ state: "hidden" });
  const assigned = (await instructor.rooms()).find((r) => r.id === extra.id)!;
  assert.equal(assigned.tasks[0].title, "Weekly reflection");
  assert.equal(assigned.tasks[0].term, "Final");
  assert.equal(
    assigned.tasks[0].criteria,
    "Show your calculations and explain each step.",
  );
  assert.equal(assigned.tasks[0].fileName, "guide.pdf");
  assert.equal(assigned.tasks[0].start, Date.parse("2027-10-01T08:00+08:00"));
  assert.equal(assigned.tasks[0].due, Date.parse("2027-10-12T09:30+08:00"));
  assert.equal((await read()).tasks.length, graded.tasks.length);
  await page.goto(process.env.WEB_ORIGIN + "/activities?class=" + extra.id);
  await page.getByText("Weekly reflection", { exact: true }).click();
  await click("Hide activity");
  await page.getByText("Hidden", { exact: true }).waitFor();
  await click("Hide attachment");
  await page.getByText("Hidden · Attachment hidden", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("Weekly reflection", { exact: true }).click();
  await page.screenshot({
    animations: "disabled",
    path: "docs/screens/hidden-activity.png",
  });
  await click("Unhide activity");
  await page.getByText("Attachment hidden", { exact: true }).waitFor();
  await click("Unhide attachment");
  await page
    .getByRole("button", { name: "Hide attachment", exact: true })
    .waitFor();
  await click("Edit activity");
  await click("Remove file");
  await click("Cancel");
  await chooseAction("Discard");
  await dialog.waitFor({ state: "hidden" });
  const kept = (await instructor.rooms()).find((r) => r.id === extra.id)!;
  assert.equal(kept.tasks[0].file, assigned.tasks[0].file);
  console.log("Cancelled material removal preserved the original file");
  const deletionFixture = { name: "Demo", email:"delete@example.org", password:randomUUID() };
  await register(deletionFixture);
  const expected = await Promise.all(
    ["rooms", "workspace"].map(
      async (path) =>
        (
          await request(app)
            .get("/api/v1/" + path)
            .set("Authorization", bearer)
            .expect(200)
        ).body,
    ),
  );
  // Stop the development client's polling before replacing both servers.
  await page.goto("about:blank");
  await server.close();
  await new Promise<void>((resolve) => api.close(() => resolve()));
  await mongoose.disconnect();
  await verifyDocuments(
    page,
    expected[0][0],
    retainedId,
    teacher.token,
    expected,
    deletionFixture,
  );
  await page.getByText("Welcome back").waitFor();
  assert.deepEqual(errors, []);
  console.log("Portal checks passed");
} finally {
  await browser.close();
  if (api.listening) {
    await server.close();
    api.close();
  }
  await mongoose.disconnect();
  await mongo.stop();
}
