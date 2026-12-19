import { create } from "zustand";

interface TabMemoryState {
  /** Last URL (path and query) seen on each tab's screen, by tab root. */
  urls: Record<string, string>;
  remember: (tabRoot: string, url: string) => void;
}

/**
 * Where each tab was left, for this session. A native tab bar returns you to
 * the screen as you left it; here that means the same query string (search
 * filters, the map's camera, 2D or 3D). In memory only: a reload starts fresh.
 */
export const useTabMemory = create<TabMemoryState>((set) => ({
  urls: {},
  remember: (tabRoot, url) =>
    set((state) => (state.urls[tabRoot] === url ? state : { urls: { ...state.urls, [tabRoot]: url } })),
}));
