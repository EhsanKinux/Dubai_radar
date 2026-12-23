import type { SavedEntry } from "../types";
import { savedKey } from "./items";

/** How the last exchange with the account went; `null` before the first. */
export type SyncStatus = "ok" | "signed-out" | "failed" | null;

/** A short message about the list, shown over the page by `SavedSync`. */
export type SavedNotice =
  | { type: "guest" }
  | { type: "full" }
  | { type: "gone"; count: number }
  | { type: "failed" }
  | { type: "removed"; entry: SavedEntry };

export interface SavedState {
  /** `unavailable`: the browser keeps nothing for this site. */
  device: "loading" | "ready" | "unavailable";
  entries: SavedEntry[];
  keys: ReadonlySet<string>;
  unsent: number;
  sync: SyncStatus;
  notice: SavedNotice | null;
  /** How many were saved by hand since the page opened. */
  savedByHand: number;
}

export const initialState: SavedState = {
  device: "loading",
  entries: [],
  keys: new Set(),
  unsent: 0,
  sync: null,
  notice: null,
  savedByHand: 0,
};

let state = initialState;
let watching = false;
const listeners = new Set<() => void>();

export const getSavedState = () => state;

export function setSavedState(change: Partial<SavedState>) {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}

/**
 * Follows the device's list, including changes made in other tabs. The
 * database code loads with the first heart or list on a page, after the page
 * itself is up (ADR-027).
 */
function watch() {
  if (watching) return;
  watching = true;
  import("./device-list").then(
    ({ followList }) =>
      followList(
        ({ entries, unsent }) =>
          setSavedState({
            device: "ready",
            entries,
            keys: new Set(entries.map(({ item }) => savedKey(item))),
            unsent,
          }),
        () => setSavedState({ device: "unavailable" }),
      ),
    () => {
      // Offline before the code was ever loaded: the next heart tries again.
      watching = false;
      setSavedState({ device: "unavailable" });
    },
  );
}

export function subscribeToSaved(listener: () => void): () => void {
  listeners.add(listener);
  watch();
  return () => listeners.delete(listener);
}
