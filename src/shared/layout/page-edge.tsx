"use client";

import { useLayoutEffect } from "react";

/**
 * For the pages that look the same in both themes: the phone's status bar takes
 * their colour, and the theme's own back when they are left. `light` for the
 * map and the 3D pages, `night` for the introduction.
 */
export function PageEdge({ tone }: { tone: "light" | "night" }) {
  useLayoutEffect(() => {
    document.documentElement.dataset.edge = tone;
    return () => {
      delete document.documentElement.dataset.edge;
    };
  }, [tone]);
  return null;
}
