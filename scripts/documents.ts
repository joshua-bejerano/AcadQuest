import { build } from "vite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import type { Page } from "playwright";
import {
  names,
  href,
  infoPages,
} from "../apps/instructor-web/src/routes/routes.ts";
import assert from "node:assert/strict";
import type { Room } from "../packages/shared/index.ts";

export async function verifyDocuments(
  page: Page,
  room: Room,
  quiz: string,
  token: string,
  expected: unknown,
  student:{email:string;password:string},
) {
  process.env.NODE_ENV = "production";
  // Exercise the same single-origin deployment as Render after the API restarts.
  process.env.VITE_API_URL = "";
  const ios = "https://testflight.apple.com/join/Example1";
  const android = "https://downloads.example.org/AcadQuest.apk";
  process.env.VITE_IOS_DOWNLOAD_URL = ios;
  process.env.VITE_ANDROID_DOWNLOAD_URL = android;
  const base = process.env.WEB_ORIGIN!;
  const outDir = mkdtempSync(join(tmpdir(), "aq-web-"));
  await build({
    root: "apps/instructor-web",
    build: { outDir },
    logLevel: "error",
  });
  const child = spawn(
    process.execPath,
    ["apps/server/dist/apps/server/main.js"],
    {
      env: {
        ...process.env,
        PORT: new URL(base).port,
        WEB_DIST: outDir,
        WEB_ORIGIN: "",
        RENDER_EXTERNAL_URL: base,
        RENDER: "true",
      },
      stdio: "inherit",
    },
  );
  const guest = await (await page.context().browser()!.newContext()).newPage();
  try {
    const snapshot = async () =>
      Promise.all(
        ["rooms", "workspace"].map(async (path) => {
          const res = await fetch(base + "/api/v1/" + path, {
            headers: { Authorization: "Bearer " + token },
            signal: AbortSignal.timeout(15000),
          });
          assert(res.ok);
          return res.json();
        }),
      );
    for (let i = 0; i < 100; i++) {
      if (
        await fetch(base + "/healthz").then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal((await fetch(base + "/healthz")).status, 200);
    assert.equal(
      (
        await fetch(base + "/api/v1/rooms", {
          headers: { Origin: "https://untrusted.example" },
        })
      ).status,
      403,
    );
    assert.equal((await fetch(base + "/unknown-page")).status, 404);
    assert.deepEqual(await snapshot(), expected);
    console.log("API process restart preserved rooms, drafts and settings");
    await guest.goto(base + "/privacy");
    await guest
      .getByRole("link", { name: "Delete your AcadQuest account" })
      .click();
    await guest.getByLabel("Email", { exact: true }).fill(student.email);
    await guest.getByLabel("Current password").fill(student.password);
    const remove = guest.getByRole("button", {
      name: "Delete account",
      exact: true,
    });
    await remove.click();
    await guest.getByRole("button", { name: "Cancel" }).click();
    await remove.click();
    await guest.getByRole("button", { name: "Confirm deletion" }).click();
    await guest.getByText(/account has been deleted/).waitFor();
    await guest.goto(base + "/grades");
    await guest.waitForURL(/\/login/);
    for (const name of names) {
      if (name === "Student dashboard") {
        await page.goto(base + href(name));
        await page.waitForURL(base + "/dashboard");
        await page.getByRole("navigation",{name:"Instructor pages"}).waitFor();
        continue;
      }
      const info = infoPages.includes(name);
      const pub = name==="Verify email" || info || name === "Landing" || name === "Login";
      const p = pub ? guest : page;
      const id =
        name === "Lesson editor" || name === "Lesson viewer"
          ? room.lessons[0].id
          : name === "Assessment editor"
            ? quiz
            : name === "Assessment results"
              ? room.quizzes[0].id
              : name === "Submissions"
                ? room.tasks[0].id
                : undefined;
      const url = base + href(name, pub ? undefined : room.id, id);
      const ready = async (tab: Page) => {
        const container = name === "Verify email" ? ".verification"
          : info ? ".publicInfo"
          : name === "Landing" ? ".aq-site"
          : pub ? ".welcome" : ".workspace main";
        await tab.locator(container).waitFor({ timeout: 7000 });
        if (name === "Landing" || name === "Login") {
          for (const [label, url] of [
            ["Download for iOS", ios],
            ["Download for Android", android],
          ]) {
            const link = tab.getByRole("link", { name: label });
            assert.equal(await link.getAttribute("href"), url);
            assert.equal(
              await tab
                .locator(name === "Landing" ? "#download" : ".mobilePromo")
                .getByRole("link", { name: label })
                .count(),
              1,
            );
          }
        }
        if (name === "Lesson viewer")
          await tab
            .frameLocator("iframe.lessonReader")
            .locator('canvas[data-rendered="1"]')
            .waitFor();
        if (name === "Question Banks")
          await tab
            .locator(".bankTable tbody tr")
            .first()
            .waitFor({ timeout: 7000 });
        if (name === "Dashboard") {
          await tab
            .getByText("Quick Actions", { exact: true })
            .waitFor({ timeout: 7000 });
          await tab.getByRole("heading", { name: "Quick Links" }).waitFor();
          assert.equal(
            await tab.locator(".analytics, .totals, .chartGrid").count(),
            0,
          );
        }
        if (name === "Analytics") {
          await tab
            .locator(".recharts-line-dot")
            .first()
            .waitFor({ timeout: 7000 });
        }
        assert.equal(
          await tab.locator("#root").getAttribute("data-page"),
          name,
        );
        assert.equal(new URL(tab.url()).pathname, new URL(url).pathname);
      };
      console.log("Checking", name);
      assert.equal((await p.goto(url))?.status(), 200);
      await ready(p);
      await p.reload();
      await p.evaluate(() => document.fonts.ready.then(() => true));
      await ready(p);
      const checkLayout = async () => {
        const viewport = p.viewportSize()!;
        for (const width of [320, 375, 768, viewport.width]) {
          await p.setViewportSize({ ...viewport, width });
          // Chart canvases and form controls remeasure after the resize event.
          await p
            .waitForFunction(
              () => document.documentElement.scrollWidth <= innerWidth,
              undefined,
              { timeout: 1500 },
            )
            .catch(() => assert.fail(name + " overflows at " + width + "px"));
        }
        if (name === "Landing") {
          const cards = p.locator(".aq-cell");
          assert.equal(await cards.count(), 6);
          await cards.first().focus();
          await p.keyboard.press("Enter");
          const preview = p.getByRole("dialog", { name: "Classes" });
          await preview.waitFor();
          await preview.getByRole("button", { name: "Next preview" }).click();
          await p.getByRole("dialog", { name: "Lessons" }).waitFor();
          await p.keyboard.press("Escape");
          assert(await cards.first().evaluate((el) => document.activeElement === el));
          await p.evaluate(() => window.scrollTo(0, 0));
          return;
        }
        const fills = await p
          .locator("a, button, input, select, textarea")
          .evaluateAll((controls) =>
            controls
              .filter(
                (el) =>
                  !el.closest("[inert]") &&
                  !el.matches(
                    ".navMenu a[aria-current], .solid, .primary, .rollChoices [aria-pressed=true], .destructive:hover, [type=checkbox], [type=radio]",
                  ),
              )
              .filter(
                (el) =>
                  getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)",
              )
              .map((el) => el.outerHTML.slice(0, 100)),
          );
        assert.deepEqual(fills, [], name + " unexpected control backgrounds");
      };
      await checkLayout();
      await p.screenshot({
        path:
          "docs/screens/web-" +
          name.toLowerCase().replaceAll(" ", "-") +
          ".png",
        fullPage: true,
      });
      await p.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
      await p.locator('html[data-theme="dark"]').waitFor({ state: "attached" });
      await checkLayout();
      await p.screenshot({
        path:
          "docs/screens/dark-" +
          name.toLowerCase().replaceAll(" ", "-") +
          ".png",
        fullPage: true,
      });
      await p.emulateMedia({
        colorScheme: "light",
        reducedMotion: "no-preference",
      });
      const tab = await p.context().newPage();
      await tab.goto(url);
      await ready(tab);
      await tab.close();
      await p.goto(
        base +
          (pub
            ? name === "Landing"
              ? "/login"
              : "/"
            : name === "Dashboard"
              ? "/classes"
              : "/dashboard"),
      );
      await p.locator(pub ? (name === "Landing" ? ".welcome" : ".aq-site") : ".workspace main").waitFor();
      await p.goBack();
      await ready(p);
      await p.goForward();
      await p.goBack();
      await ready(p);
      if (id)
        await p.screenshot({
          path:
            "docs/screens/" + name.toLowerCase().replaceAll(" ", "-") + ".png",
        });
    }
    assert.deepEqual(await snapshot(), expected);
    await page.goto(base + "/settings");
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.getByText("Welcome back").waitFor();
  } finally {
    child.kill();
    await guest.close();
  }
}
