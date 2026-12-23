import { en } from "./messages/en";

export { defaultLocale, localeDirection, locales, type Locale } from "./config";

/** Shape every locale catalog must satisfy. */
export type Messages = typeof en;

/**
 * Active message catalog. With a single locale this is a static import, which
 * keeps pages fully prerenderable. When Arabic is added this becomes a
 * per-locale lookup (see docs/DECISIONS.md, ADR-007).
 */
export const messages: Messages = en;
