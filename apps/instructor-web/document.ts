import { markUrl } from "../../packages/shared/brand.ts";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Page } from "./src/routes/routes.ts";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function builtEntry(root: string) {
  const manifest = JSON.parse(
    readFileSync(resolve(root, ".vite/manifest.json"), "utf8"),
  );
  return manifest["src/main.tsx"] as { file: string; css?: string[] };
}
export function renderDocument(
  page: Page,
  entry: { file: string; css?: string[] } = { file: "src/main.tsx" },
) {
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
          h("link", {
            rel: "icon",
            type: "image/svg+xml",
            href: markUrl.light,
          }),
          h("title", null, page + " · AcadQuest"),
          entry.css?.map((file) =>
            h("link", { key: file, rel: "stylesheet", href: "/" + file }),
          ),
        ),
        h(
          "body",
          null,
          h("div", { id: "root", "data-page": page }),
          h("script", { type: "module", src: "/" + entry.file }),
        ),
      ),
    )
  );
}
