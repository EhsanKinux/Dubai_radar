import { create } from "zustand";

import type { ListingPurpose } from "../types";

interface PurposeState {
  purpose: ListingPurpose;
  setPurpose: (purpose: ListingPurpose) => void;
}

/**
 * Whether the visitor is looking to buy or rent. Shared by the home screen's
 * switch and the sections it filters. In memory only: the search screen keeps
 * its own value in the URL.
 */
export const usePurposeStore = create<PurposeState>((set) => ({
  purpose: "buy",
  setPurpose: (purpose) => set({ purpose }),
}));
