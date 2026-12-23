"use client";

import { useEffect } from "react";

import { rememberBuilding, type RecentBuilding } from "../lib/recent-buildings";

/** Remembers a building on this device when its page is opened. Renders nothing. */
export function KeepRecent({ building }: { building: RecentBuilding }) {
  useEffect(() => rememberBuilding(building), [building]);
  return null;
}
