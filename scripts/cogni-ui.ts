import { createServer } from "node:http";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import mongoose from "mongoose";
import { documents } from "../apps/instructor-web/serve.ts";
import { captureMail } from "./mail.ts";
const server = createServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + (server.address() as { port: number }).port;
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const mail = captureMail();
Object.assign(process.env, {
  WEB_ORIGIN: base,
  APP_URL: base,
  API_URL: base,
  MONGO_URI: mongo.getUri(),
  JWT_SECRET: randomUUID(),
});
const { app, attachMessaging, register } =
  await import("../apps/server/api.ts");
app.use(documents(resolve("apps/instructor-web/dist")));
server.on("request", app);
attachMessaging(server);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const api = request(app);
  const page = await browser.newPage({ baseURL: base });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(20000);
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const teacher = {
    name: "Maria Santos",
    email: "maria@example.org",
    password: randomUUID(),
  };
  await register(teacher, true);
  const { token, id: teacherId } = (
    await api.post("/api/v1/login").send(teacher).expect(200)
  ).body;
  let classroom: { id: string; code: string } | undefined;
  for (const name of [
    "Applied mathematics",
    "Introduction to programming",
    "Physics",
    "Art and design",
    "Literature",
    "World history",
  ]) {
    const room = await api
      .post("/api/v1/rooms")
      .auth(token, { type: "bearer" })
      .send({ name, section: "Section A" })
      .expect(200);
    classroom ??= room.body;
  }
  await page.goto("/login");
  await click("Create student account");
  const learner = "student@example.org",
    password = randomUUID();
  await page.getByLabel("Full name", { exact: true }).fill("Alex Lopez");
  await page.getByLabel("Email", { exact: true }).fill(learner);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await click("Choose date");
  await page.locator(".month button:enabled").first().click();
  await click("Apply");
  await page.locator(".choiceTrigger").click();
  await click("Prefer not to say");
  assert.equal(
    await page.locator("select[name=gender]").inputValue(),
    "Prefer not to say",
  );
  assert.match(
    await page.locator("input[name=birthday]").inputValue(),
    /^\d{4}-\d\d-01$/,
  );
  let release!: () => void;
  const requestGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/v1/register",
    async (route) => {
      await requestGate;
      await route.continue();
    },
    { times: 1 },
  );
  await click("Create account");
  try {
    const surface = page.locator("dialog.processingStage[data-phase=pending]");
    await surface.waitFor();
    assert.equal(
      await surface.getAttribute("aria-label"),
      "Creating your account",
    );
    await surface.locator(".processPiece").evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished));
    });
    await page.screenshot({ path: resolve(tmpdir(), "cogni-processing.png") });
  } finally {
    release();
  }
  await page.getByText("Check your email", { exact: true }).waitFor();
  await page.goto(mail.link(learner).href);
  await click("Verify email and sign in");
  await page.waitForURL("**/student/dashboard");
  await page.getByText("Join your first class", { exact: true }).waitFor();
  assert(classroom);
  const student = (
    await api
      .post("/api/v1/login")
      .send({ email: learner, password })
      .expect(200)
  ).body;
  await api
    .post("/api/v1/rooms/" + classroom.code + "/join")
    .auth(student.token, { type: "bearer" })
    .send({})
    .expect(200);
  await api
    .post("/api/v1/rooms/" + classroom.id + "/approveStudent")
    .auth(token, { type: "bearer" })
    .send({ id: student.id })
    .expect(200);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/users/" + teacherId);
  await click("Review instructor");
  for (const label of [
    "Teaching quality",
    "Communication",
    "Clarity",
    "Engagement",
    "Helpfulness",
  ])
    await click(label + " 5");
  await page
    .locator("textarea")
    .fill("Helpful walkthroughs and clear examples.");
  await click("Save review");
  await page.locator(".score").waitFor();
  await page.reload();
  await page.locator(".score").waitFor();
  assert.equal((await page.locator(".score").innerText()).trim(), "5.00");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.locator(".score").scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(tmpdir(), "cogni-reviews.png") });
  await click("Show all 1 review");
  await page.getByRole("dialog", { name: "All reviews" }).waitFor();
  await page.keyboard.press("Escape");
  for (const route of [
    "/student/dashboard",
    "/classes",
    "/classes/" + classroom.id,
    "/lessons",
    "/assessments",
    "/activities",
    "/rewards",
    "/grades",
    "/messages",
    "/profile",
    "/settings",
  ]) {
    await page.goto(route);
    await page.locator("main").first().waitFor();
    await page.waitForTimeout(210);
    assert.equal(new URL(page.url()).pathname, route);
    if (route === "/student/dashboard")
      await page.screenshot({ path: resolve(tmpdir(), "cogni-student.png") });
    if (
      !(await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ))
    )
      errors.push("student overflow " + route);
  }
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(teacher.email);
  await click("Continue with email");
  await page.getByText("Check your email", { exact: true }).waitFor();
  await page.goto(mail.link(teacher.email).href);
  await page.getByRole("button", { name: "Confirm sign-in" }).waitFor();
  assert.equal(new URL(page.url()).hash, "");
  await click("Confirm sign-in");
  await page.waitForURL(/\/dashboard(?:\?|$)/);
  await page.locator(".tile").first().waitFor();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.waitForTimeout(320);
    const fit = await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    assert(fit, "overflow at " + width);
    if (width === 1440 || width === 390)
      await page.screenshot({
        path: resolve(tmpdir(), "cogni-" + width + ".png"),
      });
    if (width > 760) {
      const box = await page.locator(".goSearch").boundingBox();
      assert(box && box.width === 48 && box.height === 48, JSON.stringify(box));
    } else {
      const buttons = await page
        .locator(".glassDock :is(button,a):visible")
        .evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect().width));
      assert.deepEqual(buttons, [48, 48, 48, 48, 48]);
    }
  }
  await page.locator(".glassDock [aria-label=Learning]").click();
  await page.getByRole("dialog", { name: "Learning" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.locator(".miniSearch").click();
  await page.getByRole("combobox").fill("Math");
  await page.locator("#suggestions a").first().waitFor();
  await page
    .locator("#suggestions")
    .evaluate(async (panel) =>
      Promise.all(panel.getAnimations().map((a) => a.finished)).then(() => {}),
    );
  await page.screenshot({ path: resolve(tmpdir(), "cogni-search.png") });
  await click("Filters");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Classes", exact: true })
    .click();
  await click("Apply filters");
  await page.waitForURL(/search\?q=Math&category=Classes/);
  await page.locator("main .tile").first().click();
  await page.waitForURL(/classes\//);
  await page.reload();
  await page.locator("main").waitFor();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dashboard");
  await page.locator(".tile").first().waitFor();
  await page.screenshot({ path: resolve(tmpdir(), "cogni-dark.png") });
  for (const route of [
    "/profile",
    "/settings",
    "/messages",
    "/classes",
    "/lessons",
    "/assessments",
    "/activities",
    "/rewards",
    "/grades",
    "/attendance",
    "/analytics",
    "/question-banks",
    "/students",
  ]) {
    await page.goto(route);
    await page.locator("main").first().waitFor();
    await page.waitForTimeout(150);
    if (
      !(await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ))
    ) {
      console.log(
        route,
        await page.evaluate(() =>
          Array.from(document.querySelectorAll("body *"))
            .filter(
              (x) =>
                x.getBoundingClientRect().right > innerWidth &&
                x.getBoundingClientRect().width > 0,
            )
            .slice(0, 8)
            .map((x) => [
              x.tagName,
              x.className,
              x.getBoundingClientRect().right,
            ]),
        ),
      );
      errors.push("overflow " + route);
      await page.screenshot({
        path: resolve(tmpdir(), "overflow-" + route.slice(1) + ".png"),
      });
    }
  }
  await page.context().clearCookies();
  await page.goto("/login");
  await page.locator(".authMark").waitFor();
  await page.screenshot({
    animations: "disabled",
    path: resolve(tmpdir(), "cogni-login.png"),
  });
  await click("Use password");
  await page.getByLabel("Email", { exact: true }).fill(teacher.email);
  await page.getByLabel("Password", { exact: true }).fill(teacher.password);
  await click("Sign In");
  await page.waitForURL(/\/dashboard(?:\?|$)/);
  await page.context().clearCookies();
  await page.goto("/login");
  await click("Use password");
  await page.getByLabel("Email", { exact: true }).fill(learner);
  await click("Forgot password?");
  await click("Send reset link");
  await page.getByText("Check your email", { exact: true }).waitFor();
  const reset = mail.link(learner).href;
  await page.goto(reset);
  const next = randomUUID();
  await page.getByLabel("New password").fill(next);
  await click("Reset password");
  await page.getByText("Account updated", { exact: true }).waitFor();
  await page.goto(reset);
  await page.getByRole("alert").waitFor();
  assert.equal(await page.getByLabel("New password").count(), 0);
  await page.goto("/delete-account");
  await page.getByLabel("Email", { exact: true }).fill(learner);
  await page.getByLabel("Current password").fill(next);
  await click("Delete account");
  await click("Send confirmation email");
  await page
    .getByText("Check your email and follow", { exact: false })
    .waitFor();
  await page.goto(mail.link(learner).href);
  await page
    .getByRole("button", { name: "Confirm deletion", exact: true })
    .waitFor();
  const users = mongoose.connection.db!.collection("users");
  assert(await users.findOne({ email: learner }));
  await click("Confirm deletion");
  await page.getByText("Account updated", { exact: true }).waitFor();
  assert.equal(await users.findOne({ email: learner }), null);
  assert.deepEqual(errors, []);
  console.log(
    "Chrome email and password sign-in, search, class refresh, route widths, navigation, password reset, replay rejection and deletion passed",
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
}
