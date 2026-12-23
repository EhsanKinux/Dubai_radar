import { routes } from "@/shared/config/routes";
import { storageKeys } from "@/shared/config/storage-keys";
import { removeStorage } from "@/shared/lib/browser-storage";
import { tick } from "@/shared/lib/haptics";

import { maxChangesPerSync, syncAnswerSchema } from "../schemas";
import type { SavedEntry, SavedItem, SyncRequest } from "../types";
import { applyAnswer, clearList, hideAccountList, readUnsent, restoreSaved, toggleSaved } from "./device-list";
import { getSavedState, setSavedState, type SyncStatus } from "./store";

/**
 * Keeps this device's saved list and the account's the same (ADR-026): sends
 * what changed here and takes over the answer, which is the whole list.
 */

const REQUEST_TIMEOUT_MS = 10_000;
/** Several taps in a row go out together. */
const SEND_AFTER_MS = 400;
const RETRY_AFTER_MS = 30_000;

type Result = Exclude<SyncStatus, null>;

let running: Promise<Result> | undefined;
/** Something changed while a request was on its way. */
let again = false;
/** Signing out: nothing may write the list back to this device. */
let closed = false;
let timer: number | undefined;
let guestToldOnce = false;

/** One tab at a time, so two tabs do not send the same change. */
async function withLock(work: () => Promise<Result>): Promise<Result> {
  // Only on https and localhost; without it, sending twice is harmless.
  return navigator.locks ? navigator.locks.request("dubai-radar-saved", work) : work();
}

async function exchange(): Promise<Result> {
  let unavailable = 0;
  let full = false;
  for (;;) {
    if (closed) return "signed-out";
    const { accountId, changes } = await readUnsent(maxChangesPerSync);
    const now = Date.now();
    const body: SyncRequest = {
      accountId,
      changes: changes.map(({ kind, id, action, at }) => ({
        kind,
        id,
        action,
        secondsAgo: Math.max(0, Math.round((now - at) / 1000)),
      })),
    };
    const response = await fetch(routes.api.saved, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return "failed";
    const answer = syncAnswerSchema.parse(await response.json());

    if (closed) return "signed-out";

    if (answer.status === "signed-out") {
      await hideAccountList();
      return "signed-out";
    }
    if (answer.status === "other-account") {
      // Someone else signed in here. The old list is theirs alone, and so are
      // the buildings they opened.
      removeStorage("local", storageKeys.recentBuildings);
      await clearList();
      continue;
    }
    await applyAnswer(answer, changes);
    unavailable += answer.rejected.filter(({ reason }) => reason === "not_found").length;
    full ||= answer.rejected.some(({ reason }) => reason === "limit");
    if (changes.length < maxChangesPerSync) break;
  }
  if (full) setSavedState({ notice: { type: "full" } });
  else if (unavailable > 0) setSavedState({ notice: { type: "gone", count: unavailable } });
  return "ok";
}

async function run(): Promise<Result> {
  let result: Result;
  do {
    again = false;
    result = await withLock(exchange).catch((): Result => "failed");
  } while (again && result === "ok");
  setSavedState({ sync: result });
  if (result === "failed" && getSavedState().unsent > 0) syncSoon(RETRY_AFTER_MS);
  return result;
}

export function syncSaved(): Promise<Result> {
  window.clearTimeout(timer);
  if (running) {
    again = true;
    return running;
  }
  running = run().finally(() => {
    running = undefined;
  });
  return running;
}

function syncSoon(delay = SEND_AFTER_MS) {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void syncSaved(), delay);
}

/** The heart: saves or removes at once on this device, then tells the account. */
export async function toggleSavedItem(item: SavedItem): Promise<void> {
  let saved: boolean;
  try {
    saved = await toggleSaved(item);
  } catch {
    setSavedState({ notice: { type: "failed" } });
    return;
  }
  if (saved) {
    tick();
    setSavedState({ savedByHand: getSavedState().savedByHand + 1 });
  }
  if (saved && getSavedState().sync === "signed-out" && !guestToldOnce) {
    guestToldOnce = true;
    setSavedState({ notice: { type: "guest" } });
  }
  syncSoon();
}

/** Removing on the Saved tab makes the card disappear, so it can be undone. */
export async function removeSavedEntry(entry: SavedEntry): Promise<void> {
  await toggleSavedItem(entry.item);
  if (getSavedState().notice?.type !== "failed") setSavedState({ notice: { type: "removed", entry } });
}

export async function undoRemove(entry: SavedEntry): Promise<void> {
  setSavedState({ notice: null });
  try {
    await restoreSaved(entry);
    syncSoon();
  } catch {
    setSavedState({ notice: { type: "failed" } });
  }
}

/** Before signing out: sends what waits. Answers how many changes are still unsent. */
export async function sendBeforeSignOut(): Promise<number> {
  try {
    if ((await readUnsent(1)).changes.length === 0) return 0;
    await syncSaved();
    return (await readUnsent(maxChangesPerSync)).changes.length;
  } catch {
    return 0;
  }
}

/** Signing out: the list leaves this device and stays away until the page reloads. */
export async function forgetSaved(): Promise<void> {
  closed = true;
  window.clearTimeout(timer);
  await clearList();
}
