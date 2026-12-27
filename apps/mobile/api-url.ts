export function apiOrigin(value: string | undefined, development = false) {
  if (!value?.trim())
    throw Error("Set EXPO_PUBLIC_API_URL before building the mobile app.");
  const error = "EXPO_PUBLIC_API_URL must be the HTTPS origin without a path.";
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw Error(error);
  }
  if (
    (url.protocol !== "https:" && !(development && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw Error(error);
  return url.origin;
}

// Expo Go connects to Metro on the development computer, even on a phone.
export function apiUrl(
  override: string | undefined,
  hostUri: string | undefined,
  platform: string,
  development = true,
) {
  // Expo can fall through to the release .env when a development value is empty.
  if (!development || (override?.trim() && override.trim() !== "metro"))
    return apiOrigin(override, development);
  if (hostUri) {
    const host = new URL(
      hostUri.includes("://") ? hostUri : "http://" + hostUri,
    ).hostname;
    if (host && !["localhost", "127.0.0.1", "[::1]"].includes(host))
      return "http://" + host + ":4000";
  }
  return platform === "android"
    ? "http://10.0.2.2:4000"
    : "http://127.0.0.1:4000";
}
