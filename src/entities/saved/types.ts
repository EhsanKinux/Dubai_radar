import type { z } from "zod";

import type { savedItemSchema, syncAnswerSchema, syncRequestSchema } from "./schemas";

export type SavedItem = z.infer<typeof savedItemSchema>;
export type SavedBuildingItem = Extract<SavedItem, { kind: "building" }>;
export type SavedHomeItem = Extract<SavedItem, { kind: "home" }>;
export type SyncRequest = z.infer<typeof syncRequestSchema>;
export type SyncAnswer = z.infer<typeof syncAnswerSchema>;

export interface SavedEntry {
  item: SavedItem;
  /** Epoch milliseconds. */
  savedAt: number;
}
