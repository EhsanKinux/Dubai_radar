import { liveQuery } from "dexie";

import { getDb } from "@/shared/db/app-db";

import { savedItemSchema } from "../schemas";
import type { SavedEntry, SavedItem, SyncAnswer } from "../types";
import { savedKey } from "./items";

/**
 * This device's copy of the saved list and the changes the account has not
 * seen yet (ADR-026). Browser-only.
 */

export interface DeviceList {
  entries: SavedEntry[];
  /** Changes not sent yet. */
  unsent: number;
}

export async function readList(): Promise<DeviceList> {
  const db = getDb();
  const [rows, unsent] = await Promise.all([
    db.savedItems.orderBy("savedAt").reverse().toArray(),
    db.savedChanges.count(),
  ]);
  const entries = rows.flatMap((row) => {
    const parsed = savedItemSchema.safeParse(row.item);
    return parsed.success ? [{ item: parsed.data, savedAt: row.savedAt }] : [];
  });
  return { entries, unsent };
}

/** Answers with the list now and after every change, from any tab. */
export function followList(onChange: (list: DeviceList) => void, onError: () => void): void {
  liveQuery(readList).subscribe({ next: onChange, error: onError });
}

/**
 * Saves the thing, or takes it off the list if it was on it. The change waits
 * to be sent; only the last one of each thing matters. Answers whether it is
 * saved now.
 */
export async function toggleSaved(item: SavedItem): Promise<boolean> {
  const db = getDb();
  return db.transaction("rw", db.savedItems, db.savedChanges, async () => {
    const key = savedKey(item);
    const { kind, id } = item;
    const at = Date.now();
    if (await db.savedItems.get(key)) {
      await db.savedItems.delete(key);
      await db.savedChanges.put({ key, kind, id, action: "remove", at });
      return false;
    }
    await db.savedItems.put({ key, item, savedAt: at });
    await db.savedChanges.put({ key, kind, id, action: "save", at });
    return true;
  });
}

/** Puts back something just removed, at its old place in the list. */
export async function restoreSaved({ item, savedAt }: SavedEntry): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.savedItems, db.savedChanges, async () => {
    const key = savedKey(item);
    await db.savedItems.put({ key, item, savedAt });
    await db.savedChanges.put({ key, kind: item.kind, id: item.id, action: "save", at: savedAt });
  });
}

/** Whose list this is, and its oldest unsent changes. */
export async function readUnsent(limit: number) {
  const db = getDb();
  const [owner, changes] = await Promise.all([
    db.savedOwner.get("owner"),
    db.savedChanges.orderBy("at").limit(limit).toArray(),
  ]);
  return { accountId: owner?.accountId ?? null, changes };
}

type SentChange = Awaited<ReturnType<typeof readUnsent>>["changes"][number];

/**
 * Takes over the account's list. A change made while the request was on its
 * way is still unsent, so it stays on top of the answer.
 */
export async function applyAnswer(answer: Extract<SyncAnswer, { status: "ok" }>, sent: SentChange[]) {
  const db = getDb();
  await db.transaction("rw", db.savedItems, db.savedChanges, db.savedOwner, async () => {
    for (const { key, at, action } of sent) {
      const now = await db.savedChanges.get(key);
      if (now?.at === at && now.action === action) await db.savedChanges.delete(key);
    }
    const waiting = new Map((await db.savedChanges.toArray()).map((change) => [change.key, change.action]));
    const kept = (await db.savedItems.toArray()).filter((row) => waiting.get(row.key) === "save");
    const fromAccount = answer.entries
      .map(({ item, savedAt }) => ({ key: savedKey(item), item, savedAt }))
      .filter((row) => !waiting.has(row.key));
    await db.savedItems.clear();
    await db.savedItems.bulkPut([...fromAccount, ...kept]);
    await db.savedOwner.put({ id: "owner", accountId: answer.accountId });
  });
}

/**
 * The session ended elsewhere: the account's list leaves this device. Changes
 * it never received stay, for when the same person signs in again. A list
 * made without an account is untouched.
 */
export async function hideAccountList(): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.savedItems, db.savedChanges, db.savedOwner, async () => {
    if (!(await db.savedOwner.get("owner"))) return;
    const waiting = new Set((await db.savedChanges.toArray()).map((change) => change.key));
    const gone = (await db.savedItems.toArray()).map((row) => row.key).filter((key) => !waiting.has(key));
    await db.savedItems.bulkDelete(gone);
  });
}

export async function clearList(): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.savedItems, db.savedChanges, db.savedOwner, async () => {
    await Promise.all([db.savedItems.clear(), db.savedChanges.clear(), db.savedOwner.clear()]);
  });
}
