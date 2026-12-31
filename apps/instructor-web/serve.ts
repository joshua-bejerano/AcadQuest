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
  web.get("/theme-init.js", (_req, res) =>
    res.set("Cache-Control", "no-cache").sendFile(resolve(root, "theme-init.js")),
  );
  web.get("/notifications-sw.js",(_req,res)=>res.set("Cache-Control","no-cache").sendFile(resolve(root,"notifications-sw.js")));
  web.use("/brand", express.static(resolve(root, "brand")));
  web.get("/manifest.webmanifest", (_req, res) =>
    res.sendFile(resolve(root, "manifest.webmanifest")),
  );
  const paths = ["/verify-email", "/delete-account"];
  const application = "com.acadquest.student";
  web.get("/.well-known/assetlinks.json", (_req, res) => {
    const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS || "")
      .split(",")
      .map((v) => v.trim())
      .filter((v) => /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/i.test(v));
    res.json(
      fingerprints.length
        ? [
            {
              relation: ["delegate_permission/common.handle_all_urls"],
              target: {
                namespace: "android_app",
                package_name: application,
                sha256_cert_fingerprints: fingerprints,
              },
            },
          ]
        : [],
    );
  });
  web.get("/.well-known/apple-app-site-association", (_req, res) => {
    const team = process.env.IOS_TEAM_ID;
    res.json({
      applinks: {
        apps: [],
        details:
          team && /^[A-Z0-9]{10}$/.test(team)
            ? [{ appID: team + "." + application, paths }]
            : [],
      },
    });
  });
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
