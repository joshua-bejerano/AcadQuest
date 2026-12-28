export const production = process.env.NODE_ENV === "production";
function parse(value: string) {
  const url = new URL(value);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    (url.protocol !== "https:" &&
      (production ||
        url.protocol !== "http:" ||
        !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
  )
    throw Error("Configure exact HTTPS origins.");
  return url.origin;
}
const configured = (
  process.env.WEB_ORIGIN ||
  process.env.APP_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  (production ? "" : "http://localhost:5173")
)
  .split(",")
  .map((x) => x.trim())
  .filter(Boolean)
  .map(parse);
export const allowedOrigins = new Set(configured);
export const origin = parse(process.env.APP_URL || configured[0]);
if (!allowedOrigins.has(origin))
  throw Error("APP_URL must be allowed by WEB_ORIGIN.");
export const isAllowedOrigin = (v?: string) => !!v && allowedOrigins.has(v);
export const apiOrigin = parse(process.env.API_URL || origin);
