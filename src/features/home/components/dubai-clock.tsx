"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

import { messages } from "@/shared/i18n";
import { lightOverDubai } from "@/shared/lib/dubai-light";

const time = new Intl.DateTimeFormat("en-AE", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dubai" });
const MINUTE = 60_000;

/** Tells when a new minute begins, and when the app comes back to the screen. */
function onMinute(tell: () => void): () => void {
  let timer = 0;
  const wait = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(next, MINUTE - (Date.now() % MINUTE));
  };
  const next = () => {
    tell();
    wait();
  };
  const back = () => {
    if (document.visibilityState === "visible") next();
  };
  wait();
  document.addEventListener("visibilitychange", back);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", back);
  };
}

const thisMinute = () => Math.floor(Date.now() / MINUTE);

/**
 * What time it is in Dubai. It also keeps the picture in the right light while
 * the app stays open, and gives the phone's status bar the colour of the sky
 * for as long as the picture is under it.
 */
export function DubaiClock() {
  const minute = useSyncExternalStore(onMinute, thisMinute, () => null);
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (minute !== null) document.documentElement.dataset.light = lightOverDubai(minute * MINUTE);
  }, [minute]);

  useLayoutEffect(() => {
    const picture = ref.current?.closest("section");
    if (!picture) return;
    const root = document.documentElement;
    const release = () => {
      if (root.dataset.edge === "sky") delete root.dataset.edge;
    };
    // Is the picture still at the upper edge of the screen?
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) root.dataset.edge = "sky";
        else release();
      },
      { rootMargin: "0px 0px -98% 0px" },
    );
    observer.observe(picture);
    return () => {
      observer.disconnect();
      release();
    };
  }, []);

  return (
    <p ref={ref} className="home-hero-time min-h-5 text-sm font-semibold tabular-nums">
      {minute === null ? null : messages.home.timeInDubai(time.format(minute * MINUTE))}
    </p>
  );
}
