"use client";

import { useCallback, useSyncExternalStore } from "react";

import { savedKey } from "../lib/items";
import { getSavedState, initialState, subscribeToSaved, type SavedState } from "../lib/store";
import type { SavedItem } from "../types";

const getInitial = () => initialState;

/** The whole saved list on this device. */
export function useSaved(): SavedState {
  return useSyncExternalStore(subscribeToSaved, getSavedState, getInitial);
}

/** Only whether this one is saved, so a list of hearts redraws one at a time. */
export function useIsSaved(item: SavedItem): boolean {
  const key = savedKey(item);
  return useSyncExternalStore(
    subscribeToSaved,
    useCallback(() => getSavedState().keys.has(key), [key]),
    () => false,
  );
}
