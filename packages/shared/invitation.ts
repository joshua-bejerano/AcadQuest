export function invitationCode(value: string) {
  const raw = value.trim();
  if (/^[a-f0-9]{12}$/i.test(raw)) return raw.toLowerCase();
  try {
    const url = new URL(raw);
    const candidate =
      url.searchParams.get("code") || url.pathname.split("/").filter(Boolean).at(-1);
    return candidate && /^[a-f0-9]{12}$/i.test(candidate)
      ? candidate.toLowerCase()
      : "";
  } catch {
    return "";
  }
}
