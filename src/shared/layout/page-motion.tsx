"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useState, ViewTransition } from "react";

import { followHistory, nextMotion, pageArrived, type Motion } from "@/shared/lib/page-motion";

interface Step {
  pathname: string;
  motion?: Motion;
  /** Counted, so that each one is a new element. */
  slides: number;
  fades: number;
}

/**
 * Moves the pages the way a phone's own apps do (ADR-032): a page opened from
 * another slides over it, going back slides it off again, and changing tabs is
 * a short fade. Which way it goes is on <html> as `data-motion`; the movement
 * itself is in globals.css.
 *
 * React animates a page change when a <ViewTransition> comes or goes in it.
 * This keeps one for the whole app and puts in a new one for each slide, so no
 * page and no link needs to know about it. What moves is the page as a whole:
 * <html> has a transition name of its own in the root layout, without which
 * React leaves it out. Reads the pathname: render inside <Suspense>, after the
 * pages.
 */
export function PageMotion() {
  const pathname = usePathname();
  const [step, setStep] = useState<Step>({ pathname, slides: 0, fades: 0 });

  if (step.pathname !== pathname) {
    const motion = nextMotion(step.pathname, pathname);
    setStep({
      pathname,
      motion,
      slides: step.slides + (motion === "forward" || motion === "back" ? 1 : 0),
      fades: step.fades + (motion === "fade" ? 1 : 0),
    });
  }

  useEffect(() => followHistory(), []);

  useLayoutEffect(() => {
    document.documentElement.dataset.motion = step.motion ?? "none";
    pageArrived();
  }, [step]);

  return (
    <>
      {step.slides > 0 ? (
        <ViewTransition key={step.slides} default="none">
          <span hidden />
        </ViewTransition>
      ) : null}
      {/* A sheet in the page's colour that lifts, instead of fading the page:
          glass under a see-through ancestor loses its blur (ADR-016). */}
      {step.fades > 0 ? <div key={step.fades} aria-hidden="true" className="page-veil" /> : null}
    </>
  );
}
