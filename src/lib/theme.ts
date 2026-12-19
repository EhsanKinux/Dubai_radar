import { siteConfig } from "@/config/site";
import { storageKeys } from "@/config/storage-keys";
import { writeStorage } from "@/lib/browser-storage";

export type Theme = "dark" | "light";

/**
 * The theme lives in `data-theme` on <html> (set before paint by the boot
 * script), not in React state, so server-rendered markup never depends on it.
 * These helpers are browser-only.
 */
export function getActiveTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** Keeps the browser / status-bar colour in step with the page background. */
export function syncThemeColor(theme: Theme = getActiveTheme()): void {
  const color = theme === "light" ? siteConfig.colors.paper : siteConfig.colors.night;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  // Glassy UI's attribute changes in the same frame; its provider then agrees.
  document.documentElement.dataset.lgTheme = theme;
  writeStorage("local", storageKeys.theme, theme);
  syncThemeColor(theme);
}

export function subscribeToTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
