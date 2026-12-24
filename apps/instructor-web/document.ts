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
    "AcadQuest helps students and instructors organize classes, lessons, activities, assessments, grades, and rewards.",
  About:
    "Learn about AcadQuest, a learning workspace for students and instructors.",
  Support:
    "Find help with AcadQuest student and instructor accounts and learning tools.",
  Privacy: "Read how AcadQuest handles account and learning information.",
  Terms: "Review the terms for using AcadQuest.",
  Login: "Sign in to your AcadQuest student or instructor account.",
  "Verify email": "Verify your AcadQuest account email address.",
  Dashboard: "Your private AcadQuest instructor dashboard.",
  "Student dashboard": "Your private AcadQuest student dashboard.",
  Search: "Search your private AcadQuest classes and learning materials.",
  Analytics: "Private classroom analytics in AcadQuest.",
  Classes: "Manage your private AcadQuest classes.",
  Classroom: "View a private AcadQuest classroom.",
  Lessons: "Browse lessons in your private AcadQuest workspace.",
  "New lesson": "Create a lesson in your private AcadQuest workspace.",
  "Lesson viewer": "View a lesson in your private AcadQuest workspace.",
  "Lesson editor": "Edit a lesson in your private AcadQuest workspace.",
  Assessments: "View assessments in your private AcadQuest workspace.",
  "Question Banks": "Manage private assessment question banks in AcadQuest.",
  "Create assessment":
    "Create an assessment in your private AcadQuest workspace.",
  "Assessment editor":
    "Edit an assessment in your private AcadQuest workspace.",
  "Assessment results": "View private assessment results in AcadQuest.",
  Activities: "View activities in your private AcadQuest workspace.",
  Submissions: "Review private student submissions in AcadQuest.",
  Students: "Manage students in your private AcadQuest classes.",
  Attendance: "Manage attendance in your private AcadQuest classes.",
  Grades: "View private grades in AcadQuest.",
  Rewards: "View rewards in your private AcadQuest workspace.",
  "Redemption requests": "Review private reward requests in AcadQuest.",
  Settings: "Manage your private AcadQuest account settings.",
  "Delete account": "Manage deletion of your AcadQuest account.",
};
export function siteOrigin() {
  const value =
    process.env.PUBLIC_SITE_URL?.trim() ||
    process.env.CLIENT_URL?.trim() ||
    "https://acadquest.dpdns.org";
  return new URL(value).origin;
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
      ? "AcadQuest — Learning Workspace"
      : page + " · AcadQuest";
  const description = descriptions[page];
  const indexable = publicPages.has(page);
  const organization = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "AcadQuest",
    url: origin + "/",
    description: descriptions.Landing,
  };
  const infoPage = infoContent[page as keyof typeof infoContent];
  const publicContent =
    page === "Landing"
      ? h(
          "main",
          { className: "seoLanding" },
          h("h1", null, "Learning with AcadQuest"),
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
                  "Delete your AcadQuest account",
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
          h("meta", {
            name: "viewport",
            content: "width=device-width,initial-scale=1",
          }),
          h("meta", { name: "description", content: description }),
          h("meta", {
            name: "robots",
            content: indexable ? "index,follow" : "noindex,nofollow,noarchive",
          }),
          h("link", { rel: "canonical", href: canonical }),
          h("meta", { property: "og:type", content: "website" }),
          h("meta", { property: "og:site_name", content: "AcadQuest" }),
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
