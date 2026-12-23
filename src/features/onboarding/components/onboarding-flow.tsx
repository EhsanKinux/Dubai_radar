"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Logo } from "@/shared/brand/logo";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { PageEdge } from "@/shared/layout/page-edge";
import { markOnboarded } from "@/shared/lib/onboarding-state";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

import { flyTo } from "../lib/fly-to";
import { FlightStage } from "./flight-stage";

const copy = messages.onboarding;
const lastIndex = copy.steps.length - 1;

/**
 * The introduction is one idea told as three zoom levels: city, building,
 * home. The steps are a native scroll-snap track over one picture that fills
 * the screen; the picture, the words and the buttons follow the scroll
 * position (`flight.css`), so a swipe flies the camera and the buttons only
 * scroll the track.
 *
 * Night in both themes: the pictures are, and they do not change.
 */
export function OnboardingFlow() {
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stopFlight = useRef<(() => void) | null>(null);
  const createAccountRef = useRef<HTMLAnchorElement>(null);
  /** Continue was pressed: on the last step a link takes its place. */
  const pressedContinue = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const isLastStep = activeIndex === lastIndex;

  useEffect(() => () => stopFlight.current?.(), []);

  // The button is gone then, and with it the place of whoever uses the keyboard.
  useEffect(() => {
    if (isLastStep && pressedContinue.current && document.activeElement === document.body) {
      createAccountRef.current?.focus({ preventScroll: true });
    }
    pressedContinue.current = false;
  }, [isLastStep]);

  function goToStep(index: number) {
    const track = trackRef.current;
    if (!track) return;
    stopFlight.current?.();
    stopFlight.current = flyTo(track, index);
  }

  function followScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    // `scrollLeft` is negative in RTL.
    const at = Math.abs(track.scrollLeft) / track.clientWidth;
    setActiveIndex(Math.min(Math.max(Math.round(at), 0), lastIndex));
    // Browsers without scroll timelines read the position from here.
    if (!CSS.supports("timeline-scope", "--flight")) {
      rootRef.current?.style.setProperty("--flight-at", (at / lastIndex).toFixed(4));
    }
  }

  return (
    // Everything lies in one grid cell, so a text that needs more room than the
    // screen has makes the page longer instead of being cut.
    <main
      ref={rootRef}
      data-theme="dark"
      data-lg-theme="dark"
      data-step={activeIndex}
      className="flight relative isolate grid min-h-dvh grid-cols-1 overflow-clip bg-background text-foreground *:[grid-area:1/1]"
    >
      <PageEdge tone="night" />
      <h1 className="sr-only">{copy.progressLabel}</h1>
      <FlightStage />

      <header className="flight-header pointer-events-none relative z-10 flex items-center justify-between self-start">
        <Logo />
        <Button
          asChild
          variant="ghost"
          size="sm"
          // Kept in the layout on the last step so the header doesn't shift.
          className={cn("pointer-events-auto -me-4", isLastStep && "invisible")}
        >
          <Link href={routes.home} onClick={markOnboarded}>
            {messages.common.skip}
          </Link>
        </Button>
      </header>

      <div
        ref={trackRef}
        onScroll={followScroll}
        className="flight-track flex snap-x snap-mandatory scrollbar-none overflow-x-auto overflow-y-clip overscroll-x-contain"
      >
        {copy.steps.map((step) => (
          <section
            key={step.id}
            aria-labelledby={`onboarding-${step.id}`}
            className="flight-slide flex w-full shrink-0 snap-center snap-always flex-col justify-between"
          >
            <p className="flight-place">
              {step.place}
              <br />
              {copy.credit}
            </p>
            <div className="flight-words">
              <h2 id={`onboarding-${step.id}`} className="flight-title font-display text-balance">
                {step.title}
              </h2>
              <p className="mt-3 text-pretty text-brand-ivory/80 short:mt-1.5 short:text-sm">{step.body}</p>
            </div>
          </section>
        ))}
      </div>

      <footer className="flight-footer pointer-events-none relative z-10 self-end">
        {/* Progress, labelled with what each step is about. */}
        <ol aria-label={copy.progressLabel} className="flex items-center">
          {copy.steps.map((step, index) => {
            const isActive = index === activeIndex;
            return (
              <li key={step.id} className="flex items-center">
                {index > 0 ? <span aria-hidden="true" className="h-px w-5 bg-brand-ivory/25" /> : null}
                <button
                  type="button"
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => goToStep(index)}
                  className={cn(
                    "pointer-events-auto min-h-11 min-w-11 rounded-lg px-3 text-sm font-semibold transition-colors duration-200",
                    index === 0 && "-ms-3",
                    isActive ? "text-primary" : "text-brand-ivory/70 hover:text-foreground",
                  )}
                >
                  {step.scale}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="flight-actions">
          {isLastStep ? (
            <Button asChild className="pointer-events-auto">
              <Link ref={createAccountRef} href={routes.signUp} onClick={markOnboarded}>
                {copy.createAccount}
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                pressedContinue.current = true;
                goToStep(activeIndex + 1);
              }}
              className="pointer-events-auto"
            >
              {messages.common.continue}
              <ArrowRight className="rtl:rotate-180" />
            </Button>
          )}
          {/* Waits below the edge of the screen until the last step. */}
          <div inert={!isLastStep} className="flight-more *:pointer-events-auto">
            <Button asChild variant="secondary">
              <Link href={routes.signIn} onClick={markOnboarded}>
                {copy.signIn}
              </Link>
            </Button>
            <Button asChild variant="link" size="sm">
              <Link href={routes.home} onClick={markOnboarded}>
                {copy.browseAsGuest}
              </Link>
            </Button>
          </div>
        </div>
      </footer>
    </main>
  );
}
