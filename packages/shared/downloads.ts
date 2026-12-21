import { logoPath } from "./imac";

function downloadLink(value: string | undefined, platform: "iOS" | "Android") {
  const link = value?.trim();
  if (!link || !/^https:\/\/[^/\s\\]+/i.test(link)) return;
  try {
    const url = new URL(link);
    if (url.username || url.password) return;
    if (
      url.hostname === "play.google.com" &&
      (platform !== "Android" ||
        url.pathname !== "/store/apps/details" ||
        url.searchParams.get("id") !== "com.acadquest.student")
    )
      return;
    const path = decodeURIComponent(url.pathname + url.search);
    if (/\.(ipa|aab)(?:$|[/?&#;])/i.test(path)) return;
    if (platform === "iOS" && /\.apk(?:$|[/?&#;])/i.test(path)) return;
    return url.href;
  } catch {
    return;
  }
}

export function downloads(ios?: string, android?: string) {
  return [
    {
      label: "Download for iOS",
      url: downloadLink(ios, "iOS"),
      viewBox: "333 430 30 36",
      path: logoPath,
    },
    {
      label: "Download for Android",
      url: downloadLink(android, "Android"),
      viewBox: "0 0 24 24",
      path: "M1 18a11 11 0 0 1 22 0H1Zm6-6a1.2 1.2 0 1 0 0 2.4A1.2 1.2 0 0 0 7 12Zm10 0a1.2 1.2 0 1 0 0 2.4A1.2 1.2 0 0 0 17 12ZM4.5 4.5Q4 3 5.7 3.7L9 9H7.2ZM19.5 4.5Q20 3 18.3 3.7L15 9H16.8Z",
    },
  ];
}
