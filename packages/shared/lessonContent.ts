export const formats = ["File", "Video", "Text"] as const;
export type Format = (typeof formats)[number];
export type LessonContent = { format?: Format; videoUrl?: string };
export function videoLink(value?: string) {
  if (!value) return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return "";
    if (
      ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(
        url.hostname,
      )
    ) {
      const id =
        url.hostname === "youtu.be"
          ? url.pathname.slice(1)
          : url.searchParams.get("v");
      return id && /^[\w-]{11}$/.test(id)
        ? "https://www.youtube.com/watch?v=" + id
        : "";
    }
    return /\.mp4$/i.test(url.pathname) ? url.href : "";
  } catch {
    return "";
  }
}
