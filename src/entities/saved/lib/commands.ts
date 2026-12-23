import type { SavedEntry, SavedItem } from "../types";
import { setSavedState } from "./store";

/**
 * What any page can ask of the saved list. The code that does it (the
 * device's database, the exchange with the account) loads with the first
 * request, after the page is up, so no page waits for it (ADR-027). The Saved
 * tab needs it at once and imports `./sync` itself.
 */
const load = () => import("./sync");

const failed = () => setSavedState({ notice: { type: "failed" } });

export async function syncSaved(): Promise<void> {
  // Without the code there is no connection either: the next chance comes with it.
  await load().then(({ syncSaved }) => syncSaved(), () => undefined);
}

export async function toggleSavedItem(item: SavedItem): Promise<void> {
  await load().then(({ toggleSavedItem }) => toggleSavedItem(item), failed);
}

export async function undoRemove(entry: SavedEntry): Promise<void> {
  await load().then(({ undoRemove }) => undoRemove(entry), failed);
}

/** Before signing out: sends what waits. Answers how many changes are still unsent. */
export async function sendBeforeSignOut(): Promise<number> {
  return load().then(({ sendBeforeSignOut }) => sendBeforeSignOut(), () => 0);
}
