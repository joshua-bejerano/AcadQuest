import { receiveLink } from "../linkInbox";
// Search results are transient. Start at the role's dashboard if the OS
// reopens a previous search URL while restoring a session.
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) {
  try {
    const url = new URL(path, path.startsWith("/") && process.env.EXPO_PUBLIC_APP_URL || "acadquest:///");
    if (["/verify-email", "/delete-account"].includes(url.pathname.replace(/\/$/,""))) {
      const site =
        process.env.EXPO_PUBLIC_APP_URL || process.env.EXPO_PUBLIC_API_URL;
      if (
        site &&
        !url.username && !url.password &&
        url.protocol === "https:" &&
        url.origin === new URL(site).origin
      ) {
        receiveLink({ path: url.pathname, hash: url.hash });
        return "/confirm-link";
      }
      return "/";
    }
    if (!initial) return path;
    if (
      url.hostname === "search" ||
      /^\/(?:--\/)?search\/?$/.test(url.pathname)
    )
      return "/";
  } catch {
    // Let Expo handle an unrecognized system path.
  }
  return path;
}
