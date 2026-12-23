"use client";

import { ErrorScreen, type ErrorPageProps } from "@/shared/layout/error-screen";

/** A tab that cannot be loaded. The tab bar stays, so another one can be opened. */
export default function TabError(props: ErrorPageProps) {
  return <ErrorScreen {...props} underTabBar />;
}
