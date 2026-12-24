import {
  builtEntry,
  renderDocument,
  robotsTxt,
  sitemapXml,
} from "./document.ts";
import express from "express";
import { resolvePage } from "./src/routes/routes.ts";
import { resolve } from "node:path";
export function documents(root = resolve(import.meta.dirname, "dist")) {
  const web = express();
  const entry = builtEntry(root);
  web.disable("x-powered-by");
  web.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send(robotsTxt());
  });
  web.get("/sitemap.xml", (_req, res) => {
    res.type("application/xml").send(sitemapXml());
  });
  web.use(
    "/assets",
    express.static(resolve(root, "assets"), { immutable: true, maxAge: "1y" }),
  );
  web.get(/.*/, (req, res) => {
    const route = resolvePage(req.path);
    if (!route) return res.sendStatus(404);
    res
      .set("Cache-Control", "no-store")
      .type("html")
      .send(renderDocument(route.page, entry));
  });
  return web;
}
if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename)
  documents().listen(
    Number(process.env.PORT || process.env.WEB_PORT || 5173),
    process.env.WEB_HOST || "0.0.0.0",
  );
