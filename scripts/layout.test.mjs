import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { documents } from "../apps/instructor-web/serve.ts";
import { routes } from "../apps/instructor-web/src/routes/routes.ts";
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const server = createServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const password = randomUUID(),
  admin = "administrator@example.org";
Object.assign(process.env, {
  WEB_ORIGIN: base,
  APP_URL: base,
  API_URL: base,
  MONGO_URI: db.getUri(),
  JWT_SECRET: randomUUID(),
  ADMIN_EMAIL: admin,
  ADMIN_PASSWORD: password,
});
const browser = await chromium.launch({ channel: "chrome" });
const problems = [],
  visited = new Set();
let checks = 0;
try {
  const { app, register, attachMessaging } =
    await import("../apps/server/api.ts");
  app.use(documents(resolve("apps/instructor-web/dist")));
  server.on("request", app);
  attachMessaging(server);
  const teacher = "faculty@example.org",
    student = "student@example.org";
  await register(
    {
      name: "Teacher with an exceptionally long display name",
      email: teacher,
      password,
    },
    true,
  );
  await register({ name: "Student", email: student, password });
  async function account(email) {
    const page = await browser.newPage({
      baseURL: base,
      viewport: { width: 1280, height: 820 },
    });
    page.setDefaultTimeout(9000);
    page.on("pageerror", (e) => problems.push(e.message));
    const { id, token } = await (
      await page.request.post("/api/v1/login", {
        data: { email, password },
        headers: { Origin: base },
      })
    ).json();
    assert(token);
    const call = async (path, data) => {
      const r = await page.request.fetch("/api/v1/" + path, {
        data,
        method: data ? "POST" : "GET",
        headers: { Authorization: "Bearer " + token },
      });
      assert.equal(r.status(), 200, path);
      return r.json();
    };
    return { id, page, call };
  }
  const t = await account(teacher),
    u = await account(student),
    a = await account(admin);
  const room = await t.call("rooms", {
    name: "Computer science and advanced mathematics",
    section: "Section A",
  });
  const r = "rooms/" + room.id + "/";
  await u.call("rooms/" + room.code + "/join", {});
  await t.call(r + "approveStudent", { id: u.id });
  await t.call(r + "activity", {
    title: "Assignment",
    instructions: "Explain your work.",
  });
  await t.call(r + "reward", { title: "Study pass", cost: 1 });
  await t.call(r + "quiz", {
    title: "Addition",
    questions: [
      { prompt: "Two plus two?", choices: ["Four", "Three"], key: 0 },
    ],
    seconds: 120,
    minutes: 60,
    pass: 50,
  });
  await t.call("editor", {
    id: randomUUID(),
    kind: "lesson",
    format: "Text",
    room: room.id,
    title: "Lecture",
    body: "Summary",
    version: 0,
    publish: true,
  });
  const [data] = await t.call("rooms");
  const profile = await t.call("users/" + t.id);
  const roomQuery = "?class=" + room.id;
  const ids = {
    Classroom: room.id,
    Person: u.id,
    "Shared profile": profile.profileKey,
    Submissions: data.tasks[0].id,
  };
  async function audit(page, path, selector = "main") {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.locator(selector).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (new URL(page.url()).pathname !== path.split("?")[0])
      problems.push("unexpected redirect " + path);
    for (const width of [1440, 768, 320]) {
      await page.setViewportSize({ width, height: width === 320 ? 660 : 850 });
      const issue = await page.evaluate(async () => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const root = document.documentElement;
        const errors = [];
        if (root.scrollWidth > innerWidth + 1)
          errors.push("overflow " + root.scrollWidth);
        const header = document.querySelector(".headRow");
        if (
          header &&
          header.clientHeight &&
          header.scrollHeight > header.clientHeight + 3
        )
          errors.push("header wraps");
        const nav = document.querySelector(".glassDock");
        const main = document.querySelector(".workspace main");
        if (
          nav?.clientHeight &&
          main &&
          main.getBoundingClientRect().bottom >
            root.scrollHeight - nav.clientHeight - 5
        )
          errors.push("bottom clearance");
        // Data and responsive header measurements can change the document
        // between the scroll request and the next frame. Check a stable frame.
        for (let attempt = 0; attempt < 60; attempt++) {
          const height = root.scrollHeight;
          window.scrollTo({ top: height, behavior: "instant" });
          await new Promise((resolve) => requestAnimationFrame(resolve));
          if (height !== root.scrollHeight) {
            if (attempt === 59) errors.push("unstable height");
            continue;
          }
          if (
            height > innerHeight + 10 &&
            scrollY + innerHeight < height - 2 &&
            !document.querySelector("dialog[open]")
          )
            errors.push("cannot reach bottom " + [height, innerHeight, scrollY]);
          break;
        }
        window.scrollTo({ top: 0, behavior: "instant" });
        return errors;
      });
      if (issue.length) problems.push([path, width, ...issue]);
      checks++;
    }
  }
  const guest = await browser.newPage({ baseURL: base });
  for (const [name, route] of Object.entries(routes)) {
    const id =
      ids[name] ||
      (name.startsWith("Lesson") ? data.lessons[0].id : data.quizzes[0].id);
    const path = route.replace(":id", id);
    const publicPage = [
      "Landing",
      "Login",
      "Verify email",
      "About",
      "Privacy",
      "Support",
      "Terms",
      "Delete account",
    ].includes(name);
    const page = name==="Instructors"?a.page:publicPage
      ? guest
      : name === "Student dashboard"
        ? u.page
        : t.page;

    await audit(page, path, publicPage ? "body > #root > *" : "main");
    visited.add(name);
  }
  for (const path of [
    "/student/dashboard?view=alerts",
    "/classes?view=join",
    "/classes/" + room.id,
    "/messages?peer=" + t.id,
    "/users/" + t.id,
    "/lessons/" + data.lessons[0].id,
    "/activities" + roomQuery + "&item=" + data.tasks[0].id,
    "/rewards" + roomQuery + "&item=" + data.rewards[0].id,
    "/assessments" + roomQuery + "&item=" + data.quizzes[0].id,
  ])
    await audit(u.page, path);
  for (const path of ["/dashboard", "/settings", "/profile"])
    await audit(a.page, path);
  await t.call("messages/"+u.id,{id:randomUUID(),text:"Hello class"});
  const chat=u.page;
  await chat.setViewportSize({width:390,height:780});
  await chat.goto("/student/dashboard");
  await chat.locator('a[href="/messages"]:visible').first().click();
  await chat.locator(".conversation").first().click();
  await chat.getByPlaceholder("Write a message").fill("Draft");
  const back=chat.getByLabel("Back to messages");
  assert(await back.evaluate(el=>{
    const box=el.getBoundingClientRect(),bar=el.parentElement.getBoundingClientRect();
    return box.width===44 && Math.abs(box.top+box.height/2-bar.top-bar.height/2)<2;
  }));
  await back.click();
  await chat.waitForURL("**/messages");
  await chat.goForward();
  await chat.getByPlaceholder("Write a message").waitFor();
  assert.equal(await chat.getByPlaceholder("Write a message").inputValue(),"Draft");
  await chat.goBack();
  await chat.getByLabel("Back to Cogni").click();
  await chat.waitForURL("**/student/dashboard");
  await t.page.setViewportSize({width:1440,height:640});
  await t.page.goto("/dashboard");
  await t.page.locator(".topTabs").waitFor();
  await t.page.evaluate(()=>window.scrollTo(0,300));
  const mini=t.page.locator(".miniSearch");
  await mini.waitFor();
  const bounds=await mini.boundingBox();
  assert(bounds&&Math.abs(bounds.x+bounds.width/2-720)<15);
  await mini.click();
  await t.page.locator(".explore.expanded input").first().waitFor();
  await t.page.keyboard.press("Escape");
  await t.page.evaluate(()=>window.scrollTo(0,0));
  await t.page.locator(".appHeader:not(.scrolled)").waitFor();
  for(const page of [t.page,a.page]){
    await page.setViewportSize({width:1440,height:860});
    await page.goto("/dashboard");
    await page.getByRole("button",{name:"Records",exact:true}).click();
    const link=page.getByRole("link",{name:"Instructors",exact:true});
    if(page===a.page)await link.click();
    else assert.equal(await link.count(),0);
  }
  await a.page.getByText(teacher, { exact: false }).first().waitFor();
  await a.page.getByRole("button",{name:"Add instructor"}).click();
  const dialog = a.page.locator("dialog[open]").last();
  assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await a.page.keyboard.press("Escape");
  console.log(visited.size, "route patterns,", checks, "viewport checks");
  assert.deepEqual(problems, []);
} finally {
  if (problems.length) console.log(problems);
  await browser.close();
  server.close();
  await mongoose.disconnect();
  await db.stop();
}
