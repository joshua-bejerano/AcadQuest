import { closeHttp, handleShutdown } from "./shutdown.ts";
import express from "express";
import { request as http } from "node:http";
import { request as https } from "node:https";
import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { securityHeaders } from "./security.ts";
export const domains = [
  "identity",
  "people",
  "learning",
  "reviews",
  "messaging",
  "rewards",
  "media",
] as const;
export function domainFor(path: string) {
  const p = path
    .split("?")[0]
    .replace(/^\/api\/v1\//, "")
    .toLowerCase();
  if (/^reviews(\/|$)/.test(p)) return "reviews";
  if (
    /^(auth|login|password|register|verify-email|verification|refresh|logout|account|instructor-setup)(\/|$)/.test(
      p,
    )
  )
    return "identity";
  if (p === "/internal/events" || p.startsWith("/socket.io/"))
    return "messaging";
  if (
    /^(socket\.io|conversations|messages|delivered|push|notifications)(\/|$)/.test(
      p,
    )
  )
    return "messaging";
  if (
    /^(files|photos|material|pdfjs|reward-images|settings\/photo)(\/|$)/.test(p)
  )
    return "media";
  if (
    /^(blocks|users|profiles|preferences|settings|navigation|appearance|instructors)(\/|$)/.test(
      p,
    )
  )
    return "people";
  if (
    /^rooms\/[^/]+\/(.*reward|request|cancel|approve|reject|redeem|consume|.*merit|.*claim)\/?$/.test(
      p,
    )
  )
    return "rewards";
  return "learning";
}
const key = process.env.SERVICE_SECRET || "";
export const worker = process.env.COGNI_SERVICE;
if (worker && (![...domains, "gateway"].includes(worker) || key.length < 32))
  throw Error("Invalid COGNI_SERVICE or SERVICE_SECRET");
export const guard: express.RequestHandler = (req, res, next) => {
  if (!worker || req.path === "/healthz") return next();
  const auth = Buffer.from(req.get("x-cogni-service") || "");
  if (
    domainFor(req.path) !== worker ||
    auth.length !== Buffer.byteLength(key) ||
    !timingSafeEqual(auth, Buffer.from(key))
  )
    return res.sendStatus(403);
  next();
};
export async function gateway() {
  const app = express();
  securityHeaders(app, process.env.API_URL);
  const targets = new Map(
    domains.map((d, i) => [
      d,
      new URL(
        process.env[d.toUpperCase() + "_URL"] ||
          "http://127.0.0.1:" + (4101 + i),
      ),
    ]),
  );
  if (process.env.RENDER === "true") app.set("trust proxy", 1);
  const server = createServer(app);
  const upgraded = new Set<import("node:stream").Duplex>();
  server.on("upgrade", (_request, socket) => {
    upgraded.add(socket);
    socket.once("close", () => upgraded.delete(socket));
  });
  handleShutdown(server, async () => {
    for (const socket of upgraded) socket.destroy();
    await closeHttp(server);
  });

  app.get("/healthz", async (_req, res) => {
    const ok = await Promise.all(
      [...targets.values()].map((t) =>
        fetch(new URL("/healthz", t), { signal: AbortSignal.timeout(3500) })
          .then((r) => r.ok)
          .catch(() => false),
      ),
    );
    res.sendStatus(ok.every(Boolean) ? 200 : 503);
  });
  function proxy(req: import("node:http").IncomingMessage, ip: string) {
    const path = req.url!,
      t = targets.get(domainFor(path))!;
    const headers: import("node:http").OutgoingHttpHeaders = {
      ...req.headers,
      host: t.host,
      "x-cogni-service": key,
      "x-forwarded-for": ip,
    };
    delete headers.forwarded;
    delete headers["x-forwarded-host"];
    delete headers["x-forwarded-proto"];
    return (t.protocol === "https:" ? https : http)(t, {
      path,
      headers,
      method: req.method,
      timeout: 65000,
    }).on("timeout", function (this: import("node:http").ClientRequest) {
      this.destroy();
    });
  }
  app.use((req, res, next) => {
    if (!/^\/(api\/v1|socket\.io)\//.test(req.path)) return next();
    const upstream = proxy(req, req.ip || "");
    upstream
      .on("response", (r) => {
        res.writeHead(r.statusCode || 502, r.headers);
        r.pipe(res);
      })
      .on("error", () => {
        if (!res.headersSent)
          res.status(502).json({ error: "Service unavailable" });
        else res.destroy();
      });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  });
  server.on("upgrade", (req, socket, head) => {
    if (!req.url?.startsWith("/socket.io/")) return socket.destroy();
    const up = proxy(req, req.socket.remoteAddress || "");
    up.on("upgrade", (r, peer, rest) => {
      socket.write(
        "HTTP/1.1 101 Switching Protocols\r\n" +
          Object.entries(r.headers)
            .map(([k, v]) => k + ": " + v)
            .join("\r\n") +
          "\r\n\r\n",
      );
      peer.write(head);
      socket.write(rest);
      socket.on("error", () => peer.destroy());
      peer.on("error", () => socket.destroy());
      socket.pipe(peer).pipe(socket);
    })
      .on("error", () => socket.destroy())
      .on("response", (r) => {
        r.resume();
        socket.destroy();
      })
      .end();
  });
  if (process.env.WEB_DIST)
    app.use(
      (await import("../instructor-web/serve.ts")).documents(
        process.env.WEB_DIST,
      ),
    );
  server.listen(Number(process.env.PORT || 4000), "0.0.0.0");
}
