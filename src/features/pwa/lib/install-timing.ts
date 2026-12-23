import { storageKeys } from "@/shared/config/storage-keys";
import { readStorage, writeStorage } from "@/shared/lib/browser-storage";

/** How long a closed suggestion stays away (ADR-031). */
const REST_MS = 30 * 24 * 60 * 60 * 1000;

/** Remembers the first day here. Whether today is another one: someone who came back. */
export function cameBack(): boolean {
  const today = new Date().toDateString();
  const first = readStorage("local", storageKeys.firstVisitDay);
  if (first === null) writeStorage("local", storageKeys.firstVisitDay, today);
  return first !== null && first !== today;
}

/** Not twice in one sitting, and not within 30 days of a "Not now". */
export function maySuggest(): boolean {
  if (readStorage("session", storageKeys.installSuggested) !== null) return false;
  const closedAt = Number(readStorage("local", storageKeys.installDismissedAt));
  return !(closedAt > 0 && Date.now() - closedAt < REST_MS);
}

export const noteSuggested = () => writeStorage("session", storageKeys.installSuggested, "1");
export const noteClosed = () => writeStorage("local", storageKeys.installDismissedAt, String(Date.now()));
