import "server-only";

import { syncSaved as syncWithBackend } from "@/shared/api/generated/saved/saved";

import { savedBuilding, savedHome } from "../lib/items";
import type { SyncAnswer, SyncRequest } from "../types";

/** Sends a device's changes to the account and returns the whole list. Throws when the backend fails. */
export async function syncSaved(token: string, request: SyncRequest): Promise<SyncAnswer> {
  const res = await syncWithBackend(request, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) return { status: "signed-out" };
  if (res.status === 409) return { status: "other-account" };
  if (res.status !== 200) throw new Error(`Backend answered ${res.status} to /v1/me/saved`);
  const { accountId, buildings, homes, rejected } = res.data;
  return {
    status: "ok",
    accountId,
    entries: [
      ...buildings.map(({ building, savedAt }) => ({ item: savedBuilding(building), savedAt: Date.parse(savedAt) })),
      ...homes.map(({ home, savedAt }) => ({ item: savedHome(home), savedAt: Date.parse(savedAt) })),
    ],
    rejected,
  };
}
