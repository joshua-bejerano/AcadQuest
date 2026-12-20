import type { Response } from "express";
import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";

// Retain the sanitized HTML endpoint for clients predating the paginated viewer.
export async function wordHtml(res: Response, buffer: Buffer) {
  const converted = await mammoth.convertToHtml(
    { buffer },
    {
      convertImage: mammoth.images.imgElement((image) =>
        image.read("base64").then((base64) => ({
          src: `data:${image.contentType};base64,${base64}`,
        })),
      ),
    },
  );
  const body = sanitizeHtml(converted.value, {
    allowedTags: [
      "a",
      "blockquote",
      "br",
      "caption",
      "code",
      "dd",
      "div",
      "dl",
      "dt",
      "em",
      "h1",
      "h2",
      "h3",
      "h4",
      "hr",
      "i",
      "img",
      "li",
      "ol",
      "p",
      "pre",
      "span",
      "strong",
      "sub",
      "sup",
      "table",
      "tbody",
      "td",
      "th",
      "thead",
      "tr",
      "u",
      "ul",
    ],
    allowedAttributes: { a: ["href", "title"], img: ["src", "alt", "title"] },
    allowedSchemesByTag: { img: ["data"] },
  });
  res.set("Cache-Control", "private, no-store");
  res.set(
    "Content-Security-Policy",
    "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
  );
  return res.type("html").send(`<!doctype html>
      <html><head><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        *{box-sizing:border-box}html,body{width:100%;min-height:100%;background:#fff}
        body{margin:0 auto;padding:clamp(16px,4vw,32px);max-width:900px;color:#222;font:16px/1.65 Figtree,system-ui,sans-serif;overflow-wrap:anywhere}
        h1,h2,h3,h4{line-height:1.25;margin:1.4em 0 .55em}p{margin:.65em 0}
        img{max-width:100%;height:auto}table{display:block;border-collapse:collapse;max-width:100%;margin:1em 0;overflow-x:auto}
        th,td{border:1px solid #d5d5d5;padding:7px 10px;text-align:left;vertical-align:top}
        blockquote{margin:1em 0;padding-left:1em;border-left:3px solid #ddd;color:#555}
        pre{overflow:auto;white-space:pre-wrap}ul,ol{padding-left:2em}
      </style></head><body>${body}</body></html>`);
}
