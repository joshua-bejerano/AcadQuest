// Run after the web build. Serve its real documents, cookies and CSP on loopback.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { resolve } from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { chromium } from "playwright";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import request from "supertest";
import { documents } from "../apps/instructor-web/serve.ts";
import { captureMail } from "./mail.ts";
import { mixedPdf } from "./pageFixtures.ts";
import type { Room } from "../packages/shared/index.ts";

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const base = "http://127.0.0.1:5197";
const mail = captureMail();
Object.assign(process.env, {
  WEB_ORIGIN: base,
  MONGO_URI: mongo.getUri(),
  JWT_SECRET: randomUUID(),
});
const { app, register } = await import("../apps/server/api.ts");
app.use(documents(resolve("apps/instructor-web/dist")));
const server = app.listen(5197, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: base });
page.setDefaultTimeout(7000);
const errors: string[] = [];
page.on("request", (request) => {
  const path = new URL(request.url()).pathname;
  if (["/api/v1/instructor-setup", "/api/v1/workspace"].includes(path))
    errors.push(path);
});
page.on("pageerror", (error) => errors.push(error.message));
const button = (name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).click();
const heading = (name: string | RegExp) =>
  page
    .getByRole("heading", { name, exact: typeof name === "string" })
    .first()
    .waitFor();
const field = (name: string, text: string) =>
  page.getByLabel(name, { exact: true }).fill(text);
const password = randomUUID(),
  email = "student@example.org";
const signIn = async (secret = password) => {
  await field("Email", email);
  await field("Password", secret);
  await button("Sign In");
};
async function fits() {
  await page.evaluate(() => document.fonts.ready);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    page.url(),
  );
}
try {
  const api = request(app);
  const teacher = {
    email: "teacher@example.org",
    name: "Alex",
    password: randomUUID(),
  };
  await register(teacher, true);
  const token = (await api.post("/api/v1/login").send(teacher).expect(200)).body
    .token;
  const auth = (path: string) =>
    api.post("/api/v1/" + path).auth(token, { type: "bearer" });
  const room: Pick<Room, "id" | "code"> = (
    await auth("rooms")
      .send({ name: "Applied mathematics", section: "A" })
      .expect(200)
  ).body;
  const action = (op: string, data: object) =>
    auth("rooms/" + room.id + "/" + op)
      .send(data)
      .expect(200);
  const classroom = async (): Promise<Room> =>
    (await api.get("/api/v1/rooms").auth(token, { type: "bearer" }).expect(200))
      .body[0];
  await action("activity", {
    title: "Show your work",
    instructions: "Explain your answer.",
  });
  await action("quiz", {
    title: "Addition",
    questions: [
      { prompt: "Two plus two?", choices: ["Four", "Three"], key: 0 },
    ],
    seconds: 120,
    minutes: 60,
    pass: 50,
  });
  await action("reward", { title: "Study pass", cost: 1 });
  await auth("rooms/" + room.id + "/lesson")
    .field(
      "payload",
      JSON.stringify({ title: "Numbers", body: "Lesson introduction" }),
    )
    .attach("file", mixedPdf(), "numbers.pdf")
    .expect(200);

  await page.goto("/grades");
  await page.waitForURL(/login/);
  await heading("Welcome back");
  await page.evaluate(() => document.fonts.ready);
  // Both devices must reach their final pose while the stage is still pinned.
  for (const [selector, duration] of [
    [".authViewport", 21500],
    [".mobilePromo", 15600],
  ] as const) {
    const pinned = page.locator(selector);
    await pinned.evaluate((element) => {
      const track = element.parentElement!;
      const top =
        track.getBoundingClientRect().top +
        scrollY -
        parseFloat(getComputedStyle(element).top);
      scrollTo(
        0,
        top +
          0.97 * (track.offsetHeight - element.getBoundingClientRect().height),
      );
    });
    await page.waitForFunction(
      ({ selector, duration }) => {
        const stage = document.querySelector(selector)!;
        const animations = stage
          .querySelector(".previewStage")!
          .getAnimations({ subtree: true });
        return (
          Math.abs(
            stage.getBoundingClientRect().top -
              parseFloat(getComputedStyle(stage).top),
          ) < 1 &&
          animations.some(
            (animation) =>
              Math.abs(Number(animation.currentTime) - duration) < 1,
          )
        );
      },
      { selector, duration },
    );
  }
  await page.evaluate(() => scrollTo(0, 0));
  await button("Create student account");
  await field("Full name", "Sam Santos");
  await field("Email", email);
  await field("Password", password);
  await button("Create account");
  await heading("Check your email");
  await button("Back to sign in");
  await signIn();
  await heading("Check your email");
  assert(!(await page.context().cookies()).some((c) => c.name === "refresh"));
  await page.goto("/grades");
  await page.waitForURL(/login/);
  await heading("Welcome back");
  await button("Create student account");
  await field("Full name", "Duplicate");
  await field("Email", email);
  await field("Password", password);
  await button("Create account");
  await page.getByText(/Registration is already pending/).waitFor();
  const mobile = await browser.newPage({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  });
  const accounts = mongoose.connection.db!.collection("users");
  await accounts.updateOne(
    { email },
    {
      $set: {
        "verification.expires": new Date(0),
        "verification.resendAt": new Date(0),
      },
    },
  );
  await mobile.goto(mail.link(email).href);
  await mobile
    .getByRole("heading", { name: "Verification link expired" })
    .waitFor();
  await mobile.getByLabel("Email", { exact: true }).fill(email);
  await mobile
    .getByRole("button", { name: "Resend verification email" })
    .click();
  await mobile.getByText(/a new link is on its way/).waitFor();
  await mobile.goto(mail.link(email).href);
  await mobile.getByRole("heading", { name: "Email verified" }).waitFor();
  assert.equal(new URL(mobile.url()).hash, "");
  for (const url of [mail.link(email).href, base + "/verify-email#malformed"]) {
    await mobile.goto(url);
    await mobile
      .getByRole("heading", { name: "Invalid or already used link" })
      .waitFor();
  }
  await mobile.close();
  await button("Back to sign in");
  await signIn();
  await heading("My grades");
  for (const path of [
    "/question-banks",
    "/dashboard",
    "/login?return=%2Fstudents",
    "/login?return=%2F%2Fexample.org",
    "/login?return=%2Fverify-email",
    "/",
  ]) {
    await page.goto(path);
    await heading(/Welcome, Sam/);
    assert.equal(page.url(), base + "/student/dashboard");
  }
  await page.reload();
  await page.getByRole("navigation", { name: "Student pages" }).waitFor();
  await button("Learning");
  await page
    .getByRole("link", { name: "Classes", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await heading("Classes");
  await page.getByRole("link", { name: "Join a class" }).click();
  const picture = await browser.newPage();
  const svg = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      value: room.code,
      size: 256,
      marginSize: 4,
      level: "H",
    }),
  );
  await picture.setContent(svg);
  const buffer = await picture.locator("svg").screenshot();
  await picture.close();
  for (const file of [
    { name: "class.png", mimeType: "image/png", buffer },
    { name: "class.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg) },
  ]) {
    await field("Invite code", "");
    await page.getByLabel("QR image").setInputFiles(file);
    await page.waitForFunction(
      (code) =>
        (document.querySelector("main input[required]") as HTMLInputElement)
          ?.value === code,
      room.code,
    );
  }
  await button("Check invitation");
  await button("Request enrollment");
  await page.getByText("Pending instructor approval").waitFor();
  const { name, members } = await classroom();
  const student = members[0].id;
  await action("approveStudent", { id: student });
  await button("Refresh");
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await heading(name);
  await page
    .getByRole("link", { name: "Lessons", exact: true })
    .first()
    .click();
  await page.getByRole("link", { name: /Numbers/ }).click();
  await page.locator("iframe.lessonReader").waitFor();
  await button("Mark as complete");
  await page.getByText("Lesson completed").waitFor();
  await page.goto("/activities");
  await page.getByRole("link", { name: /Show your work/ }).click();
  await field("Your answer", "A response");
  await page.getByLabel("Attachment", { exact: true }).setInputFiles({
    name: "work.pdf",
    mimeType: "application/pdf",
    buffer: mixedPdf(),
  });
  await button("Turn in");
  await button("Edit submission");
  await field("Your answer", "An edited response");
  await button("Update submission");
  await page.getByText("An edited response").waitFor();
  await page.goto("/assessments?type=Quiz");
  await page.getByRole("link", { name: /Addition/ }).click();
  await button(/Start ·/);
  await button(/\. Four/);
  await page.getByText("1 answer saved").waitFor();
  await page.reload();
  await page.getByText("1 answer saved").waitFor();
  await button("Submit answers");
  await button("Submit");
  await heading("Submitted · 1 / 1");
  const id = (await classroom()).quizzes[0].id;
  await action("close", { id });
  await action("finalize", { id });
  await page.goto("/rewards");
  await page.getByRole("link", { name: /Study pass/ }).click();
  await button("Request reward");
  await button("Request");
  await button("Cancel request");
  await page.getByText("Request cancelled").waitFor();
  await page.goto("/settings");
  await field("Current password", password);
  const nextPassword = randomUUID();
  await field("New password", nextPassword);
  await field("Confirm new password", nextPassword);
  await button("Update password");
  await page.getByText("Password updated.").waitFor();
  await button("Dark");
  await page.locator('html[data-theme="dark"]').waitFor({ state: "attached" });
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of [
      "student/dashboard",
      "student/dashboard?view=alerts",
      "classes",
      "classes/" + room.id,
      "grades",
      "activities",
      "assessments",
      "rewards",
      "settings",
    ]) {
      await page.goto("/" + path);
      await page.locator(".student main h1").waitFor();
      await page
        .getByText("Opening your classes…")
        .waitFor({ state: "hidden" });
      await fits();
      if (process.env.STUDENT_SCREENSHOTS && path === "student/dashboard")
        await page.screenshot({
          path: resolve(process.env.STUDENT_SCREENSHOTS, width + ".png"),
          fullPage: true,
        });
    }
  }
  await button("Sign out");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sign out" })
    .click();
  await heading("Welcome back");
  await page.goto("/login");
  await heading("Welcome back");
  await signIn(nextPassword);
  await heading(/Welcome, Sam/);
  assert.equal(page.url(), base + "/student/dashboard");
  assert.deepEqual(errors, []);
  console.log(
    "Student verification, role routing, QR enrollment, lessons, submissions, quiz resume, rewards, responsive navigation and logout passed",
  );
} catch (e) {
  console.error(
    page.url(),
    errors,
    await page
      .locator("body")
      .innerText()
      .catch(() => ""),
  );
  throw e;
} finally {
  await browser.close();
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
}
