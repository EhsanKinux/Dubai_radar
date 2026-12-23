"use client";

import { useEffect, useRef } from "react";

/**
 * Lets something happen inside it once, when it comes into view: styles find
 * `data-seen="no"` on it while it waits below the screen and `"yes"` from then
 * on. What is on screen when the page opens has neither and stands complete, as
 * it does without JavaScript and with reduced motion.
 */
export function WhenSeen({ children, ...props }: React.ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || done.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;

    element.dataset.seen = "no";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        done.current = true;
        element.dataset.seen = "yes";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      // Left before it was seen: it must not stay hidden.
      if (!done.current) delete element.dataset.seen;
    };
  }, []);

  return (
    <div ref={ref} {...props}>
      {children}
    </div>
  );
}
