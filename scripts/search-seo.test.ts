import assert from "node:assert/strict";
import { localSearch } from "../packages/shared/search.ts";
import {
  renderDocument,
  robotsTxt,
  sitemapXml,
  siteOrigin,
} from "../apps/instructor-web/document.ts";

const source = localSearch(
  Array.from({ length: 13 }, (_, index) => ({
    title: "Database lesson " + index,
    detail: "Lessons · Algebra",
    value: index,
  })),
);
assert.equal(
  (await source("DATABASE", new AbortController().signal)).length,
  5,
);
assert.equal(source.all?.("DATABASE").length, 13);
assert.equal(source.shortcuts?.length, 1);
assert.equal(source.shortcuts?.[0].label, "Lessons");

const landing = renderDocument("Landing");
assert.match(landing, /<title>AcadQuest — Learning Workspace<\/title>/);
assert.match(landing, /name="description"/);
assert.match(landing, /rel="canonical" href="https:/);
assert.match(landing, /property="og:title"/);
assert.match(landing, /name="twitter:card"/);
assert.match(landing, /application\/ld\+json/);
assert.match(landing, /Learning with AcadQuest/);

const privatePage = renderDocument("Grades");
assert.match(privatePage, /noindex,nofollow,noarchive/);
assert.doesNotMatch(privatePage, /<meta name="robots" content="index,follow"/);

const sitemap = sitemapXml();
assert(sitemap.includes(siteOrigin()));
assert.match(sitemap, /<loc>[^<]+\/(about|privacy|terms|support)<\/loc>/);
assert.doesNotMatch(sitemap, /dashboard|student|search|grades/i);
assert.match(robotsTxt(), /Sitemap: .*\/sitemap\.xml/);
assert.match(robotsTxt(), /Disallow: \/api\//);
assert.doesNotMatch(robotsTxt(), /Disallow: \/(dashboard|grades|search)/);

console.log(
  "Search limits, public SEO metadata, noindex, sitemap and robots passed",
);
