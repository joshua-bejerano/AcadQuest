import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { io } from "socket.io-client";
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const email = "admin@example.org",
  password = randomUUID(),
  url = "http://127.0.0.1:32400";
const child = spawn(process.execPath, ["scripts/services.mjs"], {
  stdio: "inherit",
  env: {
    PATH: process.env.PATH,
    NODE_ENV: "test",
    JWT_SECRET: randomUUID(),
    MONGO_URI: db.getUri(),
    WEB_ORIGIN: url,
    APP_URL: url,
    API_URL: url,
    ADMIN_EMAIL: email,
    ADMIN_PASSWORD: password,
    PORT: "32400",
    SERVICE_BASE_PORT: "32401",
  },
});
try {
  for (let i = 0; i < 80; i++) {
    if (
      await fetch(url + "/healthz")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    assert.equal(child.exitCode, null);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const res = await fetch(url + "/api/v1/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200);
  const { token, id } = await res.json();
  const auth = {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  };
  const post = (path, body) =>
    fetch(url + "/api/v1/" + path, {
      method: "POST",
      headers: auth,
      body: JSON.stringify(body),
    });
  const created = await post("rooms", { name: "Mathematics" });
  assert.equal(created.status, 200);
  const room = await created.json();
  assert.equal(
    (
      await post("rooms/" + room.id + "/reward", {
        title: "Notebook",
        cost: 10,
      })
    ).status,
    200,
  );
  assert.equal((await fetch(url + "/api/v1/pdfjs/viewer.mjs")).status, 200);
  assert.equal((await fetch(url + "/verify-email")).status, 200);
  for (const path of [
    "instructors",
    "rooms",
    "conversations",
    "reviews/" + id,
    "settings",
    "workspace",
  ]) {
    const r = await fetch(url + "/api/v1/" + path, {
      headers: { Authorization: "Bearer " + token },
    });
    assert.equal(r.status, 200, path);
  }
  assert.equal(
    (await fetch("http://127.0.0.1:32402/api/v1/instructors")).status,
    403,
  );
  const socket = io(url, {
    auth: { token },
    transports: ["websocket"],
    reconnection: false,
    timeout: 4000,
  });
  try {
    await new Promise((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", reject);
    });
    const ended = once(socket, "disconnect", {
      signal: AbortSignal.timeout(5000),
    });
    const logout = await fetch(url + "/api/v1/logout", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert(logout.ok);
    await ended;
  } finally {
    socket.disconnect();
  }
  console.log(
    "Gateway, private workers, login and authenticated WebSocket passed.",
  );
} finally {
  if (child.exitCode === null) {
    child.kill();
    await once(child, "exit");
  }
  await db.stop();
}
