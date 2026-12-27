// Search results are transient. Start at the role's dashboard if the OS
// reopens a previous search URL while restoring a session.
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) {
  if (!initial) return path;
  try {
    const url = new URL(path, "acadquest:///");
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
