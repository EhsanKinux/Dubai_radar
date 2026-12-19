"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { markOnboarded } from "../lib/onboarding-state";
import { BuildingScene } from "./scenes/building-scene";
import { CityScene } from "./scenes/city-scene";
import { ViewScene } from "./scenes/view-scene";

const copy = messages.onboarding;

/** One scene per step, in the order of `messages.onboarding.steps`. */
const scenes = [CityScene, BuildingScene, ViewScene];

/**
 * The introduction is one idea told as three zoom levels: city, building,
 * home. Steps are a native scroll-snap track, so swiping has the platform's
 * own momentum; the buttons just scroll it.
 */
export function OnboardingFlow() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isLastStep = activeIndex === copy.steps.length - 1;

  function goToStep(index: number) {
    const slide = trackRef.current?.children[index];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    slide?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      inline: "start",
      block: "nearest",
    });
  }

  function syncActiveStep() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    // `scrollLeft` is negative in RTL.
    const index = Math.round(Math.abs(track.scrollLeft) / track.clientWidth);
    setActiveIndex(Math.min(Math.max(index, 0), copy.steps.length - 1));
  }

  return (
    // On a short screen the page scrolls instead of squeezing the scene away.
    <main className="mx-auto flex h-dvh max-w-lg flex-col pt-safe pb-safe short:h-auto short:min-h-dvh">
      <h1 className="sr-only">{copy.progressLabel}</h1>

      <header className="flex h-11 shrink-0 items-center justify-between px-safe">
        <Logo />
        <Button
          asChild
          variant="ghost"
          size="sm"
          // Kept in the layout on the last step so the header doesn't shift.
          className={cn("-me-4 text-muted-foreground", isLastStep && "invisible")}
        >
          <Link href={routes.home} onClick={markOnboarded}>
            {messages.common.skip}
          </Link>
        </Button>
      </header>

      <div
        ref={trackRef}
        onScroll={syncActiveStep}
        className="flex min-h-0 flex-1 snap-x snap-mandatory scrollbar-none overflow-x-auto overscroll-x-contain short:flex-none"
      >
        {copy.steps.map((step, index) => {
          const Scene = scenes[index];
          return (
            <section
              key={step.id}
              aria-labelledby={`onboarding-${step.id}`}
              className="flex w-full shrink-0 snap-center snap-always flex-col gap-6 px-safe pt-5 pb-6"
            >
              <div className="relative min-h-44 flex-1 overflow-hidden rounded-3xl short:h-44 short:flex-none border border-border bg-card">
                <Scene chip={step.chip} />
              </div>
              <div>
                <h2
                  id={`onboarding-${step.id}`}
                  className="font-display text-[2.5rem] leading-[1.05] text-balance text-foreground"
                >
                  {step.title}
                </h2>
                <p className="mt-3 text-pretty text-muted-foreground">{step.body}</p>
              </div>
            </section>
          );
        })}
      </div>

      <footer className="grid shrink-0 gap-5 px-safe">
        {/* Progress, labelled with what each step is about. */}
        <ol aria-label={copy.progressLabel} className="flex items-center gap-1">
          {copy.steps.map((step, index) => {
            const isActive = index === activeIndex;
            return (
              <li key={step.id} className="flex items-center gap-1">
                {index > 0 ? (
                  <span aria-hidden="true" className="h-px w-5 bg-border" />
                ) : null}
                <button
                  type="button"
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => goToStep(index)}
                  className={cn(
                    "-my-2 min-h-11 min-w-11 rounded-lg px-2 text-sm font-semibold transition-colors duration-200",
                    isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {step.scale}
                </button>
              </li>
            );
          })}
        </ol>

        {isLastStep ? (
          <div className="grid gap-3">
            <Button asChild>
              <Link href={routes.signUp} onClick={markOnboarded}>
                {copy.createAccount}
              </Link>
            </Button>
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
        ) : (
          <Button type="button" onClick={() => goToStep(activeIndex + 1)}>
            {messages.common.continue}
            <ArrowRight className="rtl:rotate-180" />
          </Button>
        )}
      </footer>
    </main>
  );
}
