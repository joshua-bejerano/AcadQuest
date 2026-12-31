import { markUrl } from "../../../packages/shared/brand";
import { useSyncExternalStore } from "react";
import {
  motionTiming,
  floatingShadow,
  shadow,
  sizes,
  spacing,
  themeColors,
  type Appearance,
} from "../../../packages/shared/design";

const storageKey = "aq.appearance";
function readPreference(): Appearance {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === "light" || stored === "dark" || stored === "system")
      return stored;
  } catch {
    // Theme selection still follows the system when browser storage is unavailable.
  }
  return "system";
}

let preference: Appearance = readPreference();
const systemScheme = window.matchMedia("(prefers-color-scheme: dark)");

function update() {
  const root = document.documentElement;
  const colors = themeColors(
    preference,
    systemScheme.matches ? "dark" : "light",
  );
  root.dataset.theme =
    preference === "system"
      ? systemScheme.matches
        ? "dark"
        : "light"
      : preference;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon)
    icon.href = root.dataset.theme === "dark" ? markUrl.dark : markUrl.light;
  for (const value of spacing)
    root.style.setProperty("--space-" + value / 4, value + "px");
  for (const [key, value] of Object.entries(sizes))
    root.style.setProperty("--size-" + key, value + "px");
  for (const [key, value] of Object.entries(motionTiming))
    root.style.setProperty("--" + key, value + "ms");
  root.style.setProperty("--card-shadow", shadow);
  root.style.setProperty("--floating-shadow", floatingShadow);
  for (const [key, value] of Object.entries(colors))
    root.style.setProperty(
      "--" + key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase()),
      value,
    );
  const iconColor = colors.ink.slice(1);
  root.style.setProperty(
    "--select-chevron",
    `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23${iconColor}' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3 6 5 5 5-5'/%3E%3C/svg%3E")`,
  );
}

systemScheme.addEventListener("change", () => {
  if (preference === "system") update();
});

export function applyAppearance(value: Appearance) {
  preference = value;
  try {
    localStorage.setItem(storageKey, value);
  } catch {
    // Keep the in-memory preference for this page when browser storage is unavailable.
  }
  update();
}

export function currentAppearance() {
  return preference;
}

function observeTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

export function useDarkMode() {
  return useSyncExternalStore(
    observeTheme,
    () => document.documentElement.dataset.theme === "dark",
  );
}
