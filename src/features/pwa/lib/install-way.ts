import { storageKeys } from "@/shared/config/storage-keys";
import { readStorage } from "@/shared/lib/browser-storage";

/** The browsers that install from a menu of their own, each with its own steps. */
export type InstallSteps = "iphone" | "ipad" | "iosChrome" | "iosOther" | "mac" | "android" | "desktop" | "inApp";

/**
 * How someone installs the app in this browser: `prompt` where it has a dialog
 * of its own that we may open, else its steps. `installed` and `unavailable`
 * have nothing to do.
 */
export type InstallWay = "prompt" | InstallSteps | "installed" | "unavailable";

/** Browsers inside other apps. The last one is Android's web view. */
const IN_APP = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|musical_ly|BytedanceWebview|LinkedInApp|Pinterest|GSA\/|; wv\)/;
const OTHER_IOS = /FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Ddg\/|YaBrowser/;

/** Asked for when it is needed, in the browser: the browser's dialog can come and go. */
export function installWay(canPrompt: boolean): InstallWay {
  if (canPrompt) return "prompt";
  const ua = navigator.userAgent;
  // An iPad calls itself a Mac; only its touch screen gives it away.
  const ipad = ua.includes("iPad") || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const ios = ipad || /iPhone|iPod/.test(ua);
  if (IN_APP.test(ua) || (ios && !ua.includes("Safari/"))) return "inApp";
  if (ios) {
    if (ua.includes("CriOS")) return "iosChrome";
    if (OTHER_IOS.test(ua)) return "iosOther";
    return ipad ? "ipad" : "iphone";
  }
  // Told by the browser at the time; it offers its dialog again if the app has gone.
  if (readStorage("local", storageKeys.installed) === "1") return "installed";
  if (ua.includes("Android")) return "android";
  if (ua.includes("Chrome/")) return "desktop";
  const safari = /Macintosh.*Version\/(\d+).*Safari\//.exec(ua);
  return safari && Number(safari[1]) >= 17 ? "mac" : "unavailable";
}

/** Where a suggestion that nobody asked for makes sense: the way is short and known. */
export const canSuggest = (way: InstallWay) =>
  way === "prompt" || way === "iphone" || way === "ipad" || way === "iosChrome" || way === "mac";
