/**
 * Locale registry. English ships today; Arabic is planned, so layouts use
 * logical CSS properties (`ms-*`, `pe-*`, `start-*`, `text-start`) and all
 * copy lives in `./messages` rather than in components.
 */
export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const localeDirection: Record<Locale, "ltr" | "rtl"> = {
  en: "ltr",
};
