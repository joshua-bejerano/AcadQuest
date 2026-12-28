import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { domains } from "../apps/server/dist/apps/server/services.js";
const env = {
  ...process.env,
  SERVICE_SECRET: process.env.SERVICE_SECRET || randomBytes(32).toString("hex"),
  WEB_DIST: process.env.WEB_DIST || resolve("apps/instructor-web/dist"),
};
const base = Number(env.SERVICE_BASE_PORT || 4101);
domains.forEach(
  (name, i) =>
    (env[name.toUpperCase() + "_URL"] = "http://127.0.0.1:" + (base + i)),
);
const children = [...domains, "gateway"].map((name, i) =>
  spawn(process.execPath, ["apps/server/dist/apps/server/main.js"], {
    stdio: "inherit",
    env: {
      ...env,
      SERVICE_BIND: "127.0.0.1",
      COGNI_SERVICE: name,
      PORT: name === "gateway" ? env.PORT || 4000 : base + i,
    },
  }),
);
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  children.forEach((c) => c.kill());
}
for (const child of children) {
  child.on("error", () => stop(1));
  child.on("exit", (code) => stop(code ?? 1));
}
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => stop(0));
