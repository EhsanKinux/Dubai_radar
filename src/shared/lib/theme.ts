import { siteConfig } from "@/shared/config/site";
import { storageKeys } from "@/shared/config/storage-keys";

import { writeStorage } from "./browser-storage";
import { lightOverDubai, skyColors, type DubaiLight } from "./dubai-light";

export type Theme = "dark" | "light";

/**
 * The theme lives in `data-theme` on <html> (set before paint by the boot
 * script), not in React state, so server-rendered markup never depends on it.
 * These helpers are browser-only.
 */
export function getActiveTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** The colour of the page at its upper edge, which the phone's status bar takes over. */
function edgeColor(): string {
  const { splash, edge, light: hour } = document.documentElement.dataset;
  // The splash is night navy in both themes.
  if (splash !== "done" && splash !== "leaving") return siteConfig.colors.night;
  if (edge === "sky") return skyColors[(hour as DubaiLight | undefined) ?? lightOverDubai(Date.now())];
  const light = edge ? edge === "light" : getActiveTheme() === "light";
  return light ? siteConfig.colors.paper : siteConfig.colors.night;
}

/**
 * Keeps the status bar (and the browser's own bar) in the colour of the page
 * below it. It follows what is set on <html>, and puts the colour back when
 * Next.js writes its tag anew, which it does with every page.
 */
export function followThemeColor(): () => void {
  const sync = () => {
    const color = edgeColor();
    for (const tag of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      if (tag.content !== color) tag.content = color;
    }
  };
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-splash", "data-edge", "data-light"],
  });
  observer.observe(document.head, { childList: true });
  return () => observer.disconnect();
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  // Glassy UI's attribute changes in the same frame; its provider then agrees.
  document.documentElement.dataset.lgTheme = theme;
  writeStorage("local", storageKeys.theme, theme);
}

export function subscribeToTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}
