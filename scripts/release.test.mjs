import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const socket = createServer();
socket.listen(0, "127.0.0.1");
await once(socket, "listening");
const port = socket.address().port;
socket.close();
await once(socket, "close");
const dbPassword = randomUUID();
const mongo = await MongoMemoryReplSet.create({ replSet: {
  count: 1, auth: { enable: true, customRootName: "test", customRootPwd: dbPassword },
} });
const origin = "https://cogni-learning.online";
const proc = spawn(process.execPath, ["apps/server/dist/apps/server/main.js"], {
  env: {
    PATH: process.env.PATH,
    NODE_ENV: "production",
    WEB_DIST: resolve("apps/instructor-web/dist"),
    APP_URL: origin,
    API_URL: origin,
    WEB_ORIGIN: origin,
    PORT: String(port),
    MONGO_URI: mongo.getUri().replace("mongodb://", "mongodb://test:" + dbPassword + "@") + "&authSource=admin",
    JWT_SECRET: randomUUID(),
    ANDROID_SHA256_FINGERPRINTS: Array(32).fill("AA").join(":"),
    IOS_TEAM_ID: "AB12345678",
  },
  stdio: ["ignore", "ignore", "inherit"],
});
const url = "http://127.0.0.1:" + port;
try {
  for (let i = 0; i < 150; i++) {
    if (proc.exitCode !== null) throw Error("Compiled server exited");
    if (
      await fetch(url + "/healthz")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(200);
  }
  for (const path of [
    "/healthz",
    "/classes",
    "/student/dashboard",
    "/classes/example",
    "/lessons/example/edit",
    "/verify-email",
    "/delete-account",
    "/manifest.webmanifest",
    "/brand/logo-light.png",
    "/brand/icon-dark.png",
    "/.well-known/assetlinks.json",
    "/.well-known/apple-app-site-association",
  ]) {
    const r = await fetch(url + path);
    assert.equal(r.status, 200, path);
    if (path === "/classes") {
      const policy = r.headers.get("content-security-policy");
      assert.match(policy, /wasm-unsafe-eval/);
      assert.match(policy, /frame-ancestors 'none'/);
      assert.match(policy, /connect-src [^;]*wss:/);
    }
    if (path.startsWith("/.well-known/"))
      assert.match(await r.text(), /com\.acadquest\.student/);
    if (r.headers.get("content-type")?.includes("text/html")) {
      assert.match(await r.text(), /Cogni/);
      assert.match(r.headers.get("content-security-policy"), /wss:/);
      assert.equal(r.headers.get("cache-control"), "no-store");
    }
  }
  assert.equal((await fetch(url + "/missing-page")).status, 404);
  console.log(
    "Compiled production server, web assets, nested routes and app association documents passed",
  );
} finally {
  if (proc.exitCode === null) {
    const exited = once(proc, "exit");
    proc.kill();
    const [code] = await exited;
    assert.equal(code, 0, "Production service should drain on SIGTERM");
  }
  await mongo.stop();
}
