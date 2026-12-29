// Explicit opt-in only. Production HTTPS pages, a simulator recipient by default (--to-reply uses configured Reply-To),
// ephemeral API data and no access to the hosted database.
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { firefox } from "playwright";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import assert from "node:assert/strict";
const dry = process.argv.includes("--dry");
if (!dry && !process.argv.includes("--send-test"))
  throw Error(
    "Pass --send-test to send one email to the Resend delivery simulator.",
  );
const origin = process.env.APP_URL;
const email = process.argv.includes("--to-reply") ? process.env.RESEND_REPLY_TO : "delivered+cogni-" + randomUUID() + "@resend.dev";
assert(email);
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
Object.assign(process.env, {
  NODE_ENV: "production",
  MONGO_URI: mongo.getUri(),
  JWT_SECRET: randomUUID(),
  ADMIN_EMAIL: "",
  ADMIN_PASSWORD: "",
});
let capture;
let server,
  browser,
  stage = "server",
  messageId,
  href;
try {
  const { app, register } = await import("../apps/server/api.ts");
  const { verifyEmailTransport } = await import("../apps/server/email.ts");
  assert(await verifyEmailTransport());
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const local = "http://127.0.0.1:" + server.address().port;
  await register({
    email,
    password: randomUUID(),
    name: "Cogni delivery test",
  });
  stage = "Firefox TLS and public routes";
  browser = await firefox.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(35000);
  let insecure = false;
  page.on("request", (request) => {
    if (request.url().startsWith("http:")) insecure = true;
  });
  for (const path of ["/verify-email", "/delete-account", "/lessons/new"]) {
    const response = await page.goto(origin + path, { waitUntil: "commit" });
    assert(response.ok() && response.url() === origin + path);
  }
  console.log("Firefox trusted the public HTTPS routes.");
  stage = "simulator delivery";
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (url !== "https://api.resend.com/emails") return original(url, options);
    const message = JSON.parse(options.body);
    assert.equal(message.to, email);
    if (dry) {
      capture = message;
      messageId = "dry";
      return Response.json({ id: "dry" });
    }
    const response = await original(url, options);
    if (response.ok) messageId = (await response.clone().json()).id;
    return response;
  };
  const result = await fetch(local + "/api/v1/auth/request", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ purpose: "login", email }),
  });
  assert.equal(result.status, 202);
  for (let i = 0; i < 20 && !messageId; i++) await wait(500);
  globalThis.fetch = original;
  assert(messageId);
  const stored = dry
    ? Response.json(capture)
    : await fetch("https://api.resend.com/emails/" + messageId, {
        headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY },
      });
  assert(stored.ok);
  const { html, text } = await stored.json();
  if(!dry){
    stage="Resend delivery event";
    for(let i=0;i<20;i++){
      await wait(1500);
      const event=await original("https://api.resend.com/emails/"+messageId,{headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY}});
      assert(event.ok);
      const {last_event}=await event.json();
      if(["delivered","opened","clicked"].includes(last_event)){console.log("Resend confirmed recipient server delivery.");break;}
      if(!["sent","queued","delivery_delayed"].includes(last_event)||i===19)throw Error("Delivery not confirmed");
    }
  }
  href = html.match(/href="([^"]+)"/)?.[1];
  const link = new URL(href);
  assert(
    text.includes(href) &&
      link.origin === origin &&
      link.pathname === "/verify-email" &&
      !link.search &&
      /^#login\.[a-f0-9]{64}$/.test(link.hash),
  );
  console.log(
    dry
      ? "Captured test mail."
      : "Resend stored the correct HTTPS sign-in URL in both parts of the message.",
  );
  stage = "isolated API sign-in";
  // Firefox validates the deployed document and bundles. Route only API requests
  // to the same disposable server that minted this link.
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    const response = await route.fetch({
      url: local + u.pathname + u.search,
      headers: { ...(await req.allHeaders()), origin },
      maxRedirects: 0,
    });
    console.log(u.pathname.split("/").slice(0, 4).join("/"), response.status());
    await route.fulfill({ response });
  });
  stage = "Open message";
  await page.goto(href, { waitUntil: "domcontentloaded" });
  stage = "Wait for explicit confirmation";
  const button = page.getByRole("button", { name: "Confirm sign-in" });
  await button.waitFor();
  assert.equal(
    await mongoose.connection.db.collection("sessions").countDocuments(),
    0,
  );
  stage = "Confirm";
  await button.click();
  stage = "Dashboard redirect";
  await page.waitForURL(origin + "/student/dashboard", {
    waitUntil: "domcontentloaded",
  });
  stage = "Refresh";
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator(".student main").first().waitFor();
  assert.equal(page.url(), origin + "/student/dashboard");
  stage = "Secure cookie";
  const cookies = await page.context().cookies();
  assert(
    cookies.some(
      (c) =>
        c.name === "refresh" &&
        c.secure &&
        c.httpOnly &&
        c.sameSite === "Strict",
    ),
  );
  stage = "Replay";
  await page.goto(href);
  await page.getByRole("alert").first().waitFor();
  assert(!insecure);
  console.log(
    "Firefox confirmation, secure refresh cookie, dashboard reload and replay rejection passed against isolated API.",
  );
} catch (e) {
  console.error(e.name);
  console.error(
    "Failed during " + stage + ". Sensitive diagnostics suppressed.",
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.close();
  await mongoose.disconnect();
  await mongo.stop();
}
