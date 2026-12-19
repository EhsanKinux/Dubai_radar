/**
 * Scroll-driven animations' `ViewTimeline` (Chromium 115+). TypeScript's DOM
 * types do not include it yet. Glassy UI's refraction hook
 * (`components/glassyui/lib/use-refraction-filter.tsx`) constructs one behind
 * a feature check. This file sits outside the copied folder so a re-install
 * does not remove it (ADR-015). Delete it once `lib.dom` declares the type.
 */
interface ViewTimelineOptions {
  subject?: Element;
  axis?: "block" | "inline" | "x" | "y";
  inset?: string | (string | CSSNumericValue)[];
}

declare class ViewTimeline extends AnimationTimeline {
  constructor(options?: ViewTimelineOptions);
  readonly subject: Element;
  readonly source: Element | null;
  readonly axis: "block" | "inline" | "x" | "y";
  readonly startOffset: CSSNumericValue;
  readonly endOffset: CSSNumericValue;
}
