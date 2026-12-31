import { colors, darkColors } from "../../packages/shared/design.ts";
import {publicOrigin} from "../../packages/shared/deployment.ts";
import { markUrl } from "../../packages/shared/brand.ts";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { routes, type Page } from "./src/routes/routes.ts";
import { infoContent } from "./src/pages/info/content.ts";
import {
  privacySections,
  studentDeletion,
  instructorDeletion,
} from "../../packages/shared/privacy.ts";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function builtEntry(root: string) {
  const manifest = JSON.parse(
    readFileSync(resolve(root, ".vite/manifest.json"), "utf8"),
  );
  return manifest["src/main.tsx"] as { file: string; css?: string[] };
}
const publicPages = new Set<Page>([
  "Landing",
  "About",
  "Support",
  "Privacy",
  "Terms",
]);
const descriptions: Record<Page, string> = {
  Landing:
    "Cogni helps students and instructors organize classes, lessons, activities, assessments, grades, and rewards.",
  About:
    "Learn about Cogni, a learning workspace for students and instructors.",
  Support:
    "Find help with Cogni student and instructor accounts and learning tools.",
  Privacy: "Read how Cogni handles account and learning information.",
  Terms: "Review the terms for using Cogni.",
  Login: "Sign in to your Cogni student or instructor account.",
  "Verify email": "Verify your Cogni account email address.",
  Dashboard: "Your private Cogni instructor dashboard.",
  "Student dashboard": "Your private Cogni student dashboard.",
  Messages: "Private messages in Cogni.",
  Profile: "Your Cogni profile.",
  Person: "Cogni member profile.",
  "Shared profile": "Shared Cogni member profile.",
  Search: "Search your private Cogni classes and learning materials.",
  Analytics: "Private classroom analytics in Cogni.",
  Classes: "Manage your private Cogni classes.",
  Classroom: "View a private Cogni classroom.",
  Lessons: "Browse lessons in your private Cogni workspace.",
  "New lesson": "Create a lesson in your private Cogni workspace.",
  "Lesson viewer": "View a lesson in your private Cogni workspace.",
  "Lesson editor": "Edit a lesson in your private Cogni workspace.",
  Assessments: "View assessments in your private Cogni workspace.",
  "Question Banks": "Manage private assessment question banks in Cogni.",
  "Create assessment":
    "Create an assessment in your private Cogni workspace.",
  "Assessment editor":
    "Edit an assessment in your private Cogni workspace.",
  "Assessment results": "View private assessment results in Cogni.",
  Activities: "View activities in your private Cogni workspace.",
  Submissions: "Review private student submissions in Cogni.",
  Instructors: "Manage Cogni instructor accounts and class assignments.",
  Students: "Manage students in your private Cogni classes.",
  Attendance: "Manage attendance in your private Cogni classes.",
  Grades: "View private grades in Cogni.",
  Rewards: "View rewards in your private Cogni workspace.",
  "Redemption requests": "Review private reward requests in Cogni.",
  Settings: "Manage your private Cogni account settings.",
  "Delete account": "Manage deletion of your Cogni account.",
};
export function siteOrigin() {
  return new URL(process.env.APP_URL?.trim() || publicOrigin).origin;
}
export function sitemapXml() {
  const origin = siteOrigin();
  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ["/", "/about", "/support", "/privacy", "/terms"]
      .map((path) => `<url><loc>${origin}${path}</loc></url>`)
      .join("") +
    "</urlset>"
  );
}
export function robotsTxt() {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "Sitemap: " + siteOrigin() + "/sitemap.xml",
    "",
  ].join("\n");
}
export function renderDocument(
  page: Page,
  entry: { file: string; css?: string[] } = { file: "src/main.tsx" },
) {
  const origin = siteOrigin();
  const path = routes[page].replace(":id", "");
  const canonical = origin + (path === "/" ? "/" : path.replace(/\/$/, ""));
  const title =
    page === "Landing"
      ? "Cogni — Learning Workspace"
      : page + " · Cogni";
  const description = descriptions[page];
  const indexable = publicPages.has(page);
  const organization = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Cogni",
    url: origin + "/",
    description: descriptions.Landing,
  };
  const infoPage = infoContent[page as keyof typeof infoContent];
  const publicContent =
    page === "Landing"
      ? h(
          "main",
          { className: "seoLanding" },
          h("h1", null, "Learning with Cogni"),
          h("p", null, descriptions.Landing),
        )
      : infoPage && publicPages.has(page)
        ? h(
            "article",
            { className: "infoPage" },
            h("h1", null, infoPage.title),
            infoPage.paragraphs.map((paragraph) =>
              h("p", { key: paragraph }, paragraph),
            ),
            page === "Privacy" &&
              privacySections.map(([heading, body]) =>
                h(
                  "section",
                  { key: heading },
                  h("h2", null, heading),
                  h("p", null, body),
                ),
              ),
            page === "Privacy" &&
              h(
                "section",
                null,
                h("h2", null, "Delete your account"),
                h("p", null, studentDeletion),
                h("p", null, instructorDeletion),
                h(
                  "a",
                  { href: "/delete-account" },
                  "Delete your Cogni account",
                ),
              ),
          )
        : null;
  return (
    "<!doctype html>" +
    renderToStaticMarkup(
      h(
        "html",
        { lang: "en" },
        h(
          "head",
          null,
          h("meta", { charSet: "utf-8" }),
          h("script", { src: "/theme-init.js" }),
          h("style", null, `html{color-scheme:light;background:var(--canvas,${colors.canvas})}html[data-theme=dark]{color-scheme:dark;--canvas:${darkColors.canvas}}`),
          h("meta", {
            name: "viewport",
            content: "width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content",
          }),
          h("meta", { name: "description", content: description }),
          h("meta", {
            name: "robots",
            content: indexable ? "index,follow" : "noindex,nofollow,noarchive",
          }),
          h("link", { rel: "canonical", href: canonical }),
          h("meta", { property: "og:type", content: "website" }),
          h("meta", { property: "og:site_name", content: "Cogni" }),
          h("meta", { property: "og:title", content: title }),
          h("meta", { property: "og:description", content: description }),
          h("meta", { property: "og:url", content: canonical }),
          h("meta", { name: "twitter:card", content: "summary" }),
          h("meta", { name: "twitter:title", content: title }),
          h("meta", { name: "twitter:description", content: description }),
          h("link", {
            rel: "icon",
            type: "image/svg+xml",
            href: markUrl.light,
          }),
          h("link",{rel:"manifest",href:"/manifest.webmanifest"}),
          h("link",{rel:"apple-touch-icon",href:"/brand/icon.png"}),
          h("title", null, title),
          indexable &&
            page === "Landing" &&
            h("script", {
              type: "application/ld+json",
              dangerouslySetInnerHTML: {
                __html: JSON.stringify(organization).replace(/</g, "\\u003c"),
              },
            }),
          entry.css?.map((file) =>
            h("link", { key: file, rel: "stylesheet", href: "/" + file }),
          ),
        ),
        h(
          "body",
          null,
          h("div", { id: "root", "data-page": page }, publicContent),
          h("script", { type: "module", src: "/" + entry.file }),
        ),
      ),
    )
  );
}
