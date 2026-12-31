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
  // Exercise initial paint without the app bundle, including explicit overrides.
  for (const [saved, system, expected] of [
    ["system", "dark", "dark"], ["dark", "light", "dark"], ["light", "dark", "light"],
  ]) {
    const initial = await browser.newPage({ baseURL: base, colorScheme: system });
    await initial.addInitScript((value) => localStorage.setItem("aq.appearance", value), saved);
    await initial.route("**/assets/*.js", (route) => route.abort());
    await initial.goto("/login");
    assert.deepEqual(await initial.evaluate(() => [
      document.documentElement.dataset.theme,
      getComputedStyle(document.documentElement).backgroundColor,
    ]), [expected, expected === "dark" ? "rgb(16, 16, 16)" : "rgb(255, 255, 255)"]);
    await initial.close();
  }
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
    await page.locator(".loadingScreen").waitFor({state: "hidden"});
    await page.evaluate(() => document.fonts.ready);
    if (new URL(page.url()).pathname !== path.split("?")[0])
      problems.push("unexpected redirect " + path);
    for (const width of [1440, 768, 390, 320]) {
      await page.emulateMedia({
        colorScheme: width === 768 || width === 390 ? "dark" : "light",
        reducedMotion: width === 390 ? "reduce" : "no-preference",
      });
      await page.setViewportSize({ width, height: width === 320 ? 660 : 850 });
      const issue = await page.evaluate(async () => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const root = document.documentElement;
        const errors = [];
        if (root.scrollWidth > innerWidth + 1)
          errors.push("overflow " + root.scrollWidth);
        for (const el of document.querySelectorAll(".filterRail button,.pageHeading > button,.rowLinks > a,.recordOptions")) {
          const rect = el.getBoundingClientRect();
          if (!rect.height) continue;
          if (rect.height < 40 || el.scrollWidth > el.clientWidth + 2)
            errors.push("clipped or undersized action " + (el.textContent || el.className));
        }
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
      if (process.env.COGNI_QA_SCREENSHOTS && (width === 390 || width === 1440) &&
          ["/instructors","/dashboard","/student/dashboard","/login",discussion].includes(path))
        await page.screenshot({path:resolve(process.env.COGNI_QA_SCREENSHOTS, (page===t.page?"teacher-":"")+path.split("/")[1]+"-"+width+".png")});
      if (issue.length) problems.push([path, width, ...issue]);
      checks++;
    }
  }
  const path = "posts/" + room.id;
  const discussion = "/classes/" + room.id + "?view=posts";
  const draft = {action:"publish",title:"Review topics",accessAt:Date.now(),text:"Which topic should we review?",link:"https://cogni-learning.online/",poll:{options:["Geometry","Algebra"],multiple:true,visibility:"After voting"}};
  await assert.rejects(a.call(path));
  await assert.rejects(u.call(path,draft));
  await assert.rejects(t.call(path,{...draft,link:"javascript:void(0)"}));
  for (const missing of [{title:" "},{text:" "},{accessAt:undefined}])
    await assert.rejects(t.call(path,{...draft,...missing}));
  const future = Date.now()+3600000;
  await assert.rejects(t.call(path,{...draft,accessAt:future,poll:{...draft.poll,closes:future-1}}));
  await t.call(path,{...draft,accessAt:future});
  const scheduled = (await t.call(path)).posts[0];
  assert.equal(scheduled.time,future);
  assert.equal((await u.call(path)).posts.length,0);
  assert(!(await u.call(path+"?timeline=1")).entries.some(e=>e.id===scheduled.id));
  assert(!(await u.call("notifications")).items.some(n=>n.web===discussion));
  await assert.rejects(u.call(path,{action:"vote",id:scheduled.id,choices:[0]}));
  await assert.rejects(u.call(path,{action:"comment",id:scheduled.id,text:"Too soon"}));
  await t.call(path,{...draft,id:scheduled.id});

  const [post]=(await u.call(path)).posts;
  const id=post.id;
  assert(!post.poll.counts);
  await t.call(path,{action:"pin",id,pinned:true});
  assert((await u.call("notifications")).items.some(n=>n.web===discussion));
  await audit(t.page,discussion,".postCard");
  await audit(u.page,discussion,".postCard");
  for(const page of [t.page,u.page]){
    assert.equal(await page.locator(".classroomNav,.studyGrid,.classroomMetrics").count(),0);
    assert.deepEqual(await page.locator(".materialEntry strong").allTextContents(),["Lecture","Addition","Assignment"]);
  }
  assert.equal(await u.page.getByRole("button",{name:"New post"}).count(),0);
  assert.equal(await u.page.getByRole("link",{name:"View enrolled students"}).count(),0);
  await t.page.locator(".classroomQuickActions").getByRole("link",{name:"View enrolled students"}).click();
  await t.page.waitForURL("**/students?class=*&filter=Enrolled");
  await t.page.getByText("Student",{exact:true}).first().waitFor();
  await t.page.goBack();
  await t.page.locator(".materialEntry").filter({hasText:"Lecture"}).getByText(/Published/).waitFor();
  await t.page.locator(".pageHeading").getByRole("button",{name:"New post",exact:true}).click();
  const composer=t.page.locator(".postForm");
  assert.equal(await composer.getByPlaceholder("https://").count(),0);
  assert.equal(await composer.getByPlaceholder("Option 1").count(),0);
  await composer.getByPlaceholder("Post title").fill("Lecture diagram");
  await composer.locator("textarea").fill("Course image");
  await composer.getByRole("button",{name:"Link",exact:true}).click();
  await composer.getByPlaceholder("https://").fill("https://example.org/lesson");
  await composer.getByRole("button",{name:"Poll",exact:true}).click();
  await composer.getByRole("button",{name:"Add option"}).click();
  await composer.getByRole("button",{name:"Remove",exact:true}).last().click();
  await composer.getByPlaceholder("Option 1").fill("Yes");
  await composer.getByPlaceholder("Option 2").fill("No");
  await composer.locator("input[type=file]").setInputFiles("apps/mobile/assets/favicon.png");
  await composer.locator("img").waitFor();
  await composer.getByText("Publish",{exact:true}).click();
  await u.page.getByText("Course image",{exact:true}).waitFor();
  await u.page.getByAltText("Open class attachment").waitFor();
  const imagePost=(await u.call(path)).posts.find(p=>p.image);
  assert.equal(imagePost.title,"Lecture diagram");
  assert.equal(imagePost.link,"https://example.org/lesson");
  assert.deepEqual(imagePost.poll.options,["Yes","No"]);
  const imagePath = path+"/"+imagePost.id+"/image";
  await assert.rejects(a.call(imagePath));
  await t.call(path,{...draft,id:imagePost.id,accessAt:future});
  await assert.rejects(u.call(imagePath));
  assert((await t.call(imagePath)).uri.startsWith("data:image/"));
  await t.call(path,{action:"delete",id:imagePost.id});
  await u.page.getByText("Geometry",{exact:true}).click();
  await u.page.getByRole("button",{name:"Vote",exact:true}).click();
  await u.page.getByText("Vote recorded").waitFor();
  await assert.rejects(u.call(path,{action:"vote",id,choices:[1]}));
  await t.call(path,{...draft,id,accessAt:Date.now()-86400000,text:"Updated discussion"});
  assert.equal((await u.call(path)).posts[0].time, post.time);
  await u.page.getByPlaceholder("Write a comment…").fill("My question");
  await u.page.locator(".postCard form button").click();
  await u.page.getByText("My question").waitFor();
  const [updated]=(await t.call(path)).posts;
  assert.deepEqual(updated.poll.counts,[1,0]);
  assert(updated.pinned);
  const comment=updated.comments[0].id;
  await u.call(path,{action:"editComment",id,comment,text:"Updated question"});
  await t.call(path,{action:"comment",id,parent:comment,text:"Reply"});
  assert((await u.call("notifications")).items.some(n=>n.body.includes("comment")&&n.web===discussion));
  await t.call(path,{action:"deleteComment",id,comment});
  await assert.rejects(u.call(path,{action:"delete",id}));
  await t.call(path,{action:"delete",id});
  assert.deepEqual((await u.call(path)).posts,[]);
  await t.call(path,{...draft,poll:{...draft.poll,multiple:false,visibility:"After closing",closes:Date.now()+60000}});
  const second=(await u.call(path)).posts[0].id;
  const vote={action:"vote",id:second,choices:[0]};
  await assert.rejects(u.call(path,{...vote,choices:[0,1]}));
  const race=await Promise.allSettled([u.call(path,vote),u.call(path,vote)]);
  assert.equal(race.filter(v=>v.status==="fulfilled").length,1);
  assert(!(await u.call(path)).posts[0].poll.counts);
  await t.call(path,{action:"delete",id:second});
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
    "/grades"+roomQuery,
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
  await audit(t.page,"/profile?section=Reviews",".routeBack");
  await audit(u.page,"/settings?section=Notifications",".settingsContent .routeBack");
  for (const path of ["/dashboard", "/settings", "/profile"])
    await audit(a.page, path);
  await u.page.setViewportSize({width:390,height:780});
  await u.page.goto("/student/dashboard");
  const bell=u.page.getByRole("button",{name:"Notifications",exact:true});
  await bell.waitFor();
  await u.page.bringToFront();
  await u.page.waitForFunction(()=>!document.hidden);
  await t.call(r+"activity",{title:"Check the course outline",instructions:"Review your class materials."});
  const banner=u.page.locator(".noticeBanner").filter({hasText:"Check the course outline"});
  await banner.getByRole("button",{name:"Dismiss notification"}).click();
  await bell.click();
  const feed=u.page.locator(".noticeList");
  assert.equal(await feed.getByText(/Dashboard alerts|Post an announcement/).count(),0);
  await feed.getByText("Check the course outline").waitFor();
  await feed.getByRole("button",{name:"Unread",exact:true}).click();
  await feed.getByText("Check the course outline").waitFor();
  await feed.getByRole("button",{name:"Mark as read"}).click();
  await feed.getByText("No matching notifications").waitFor();
  await feed.getByRole("button",{name:"Read",exact:true}).click();
  await feed.getByText("Check the course outline").waitFor();
  await feed.getByText("0 unread",{exact:true}).waitFor();
  await u.page.keyboard.press("Escape");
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
  const search = a.page.getByRole("combobox", {name:"Search instructors"});
  await search.fill("faculty");
  await a.page.getByRole("option").filter({hasText:teacher}).first().waitFor();
  await search.press("ArrowDown");
  await search.press("Enter");
  await a.page.locator("tr[data-target=true]").filter({hasText:teacher}).waitFor();
  await a.page.getByRole("button",{name:"Add instructor"}).click();
  const dialog = a.page.locator("dialog[open]").last();
  assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await a.page.keyboard.press("Escape");
  await dialog.waitFor({state:"hidden"});
  const row = a.page.getByRole("row").filter({hasText:teacher});
  await row.getByRole("button",{name:"Edit",exact:true}).click();
  await dialog.getByLabel("Full name").fill("Updated faculty name");
  await dialog.getByRole("button",{name:"Save changes"}).click();
  await row.getByText("Updated faculty name").waitFor();
  await a.page.reload();
  await row.getByText("Updated faculty name").waitFor();
  assert.equal((await a.call("instructors")).teachers.find(user => user.id === t.id).name,"Updated faculty name");
  await assert.rejects(t.call("instructors"));
  await assert.rejects(u.call("instructors"));
  for (const width of [1280, 360]) {
    await t.page.setViewportSize({width, height: 740});
    await t.page.emulateMedia({colorScheme:width===360?"dark":"light"});
    for (const path of ["/lessons","/assessments","/classes"]) {
      await t.page.goto(path);
      const trigger = t.page.locator(".recordOptions").first();
      await trigger.click();
      const menu = t.page.locator("dialog[open]:has(.recordActions)");
      await menu.waitFor();
      assert(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if (path==="/classes") {
        await menu.getByRole("link",{name:"Grades"}).click();
        await t.page.waitForURL("**/grades*");
      } else {
        await t.page.keyboard.press("Escape");
        await menu.waitFor({state:"hidden"});
        assert(await trigger.evaluate(el=>document.activeElement===el));
      }
    }
  }
  console.log(visited.size, "route patterns,", checks, "viewport checks");
  assert.deepEqual(problems, []);
} finally {
  if (problems.length) console.log(problems);
  await browser.close();
  server.close();
  await mongoose.disconnect();
  await db.stop();
}
