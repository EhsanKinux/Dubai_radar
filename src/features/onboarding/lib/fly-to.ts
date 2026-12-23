/** From one step to the next: long enough to read as a camera move. */
const STEP_MS = 1400;

/** Sets off slowly and arrives slowly. */
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Scrolls the slides to a step at the speed of a camera. The browser's own
 * smooth scrolling takes about a third of a second, too fast to see where the
 * flight goes. Returns what stops it.
 */
export function flyTo(track: HTMLElement, index: number): () => void {
  const from = track.scrollLeft;
  // `scrollLeft` is negative in RTL.
  const side = getComputedStyle(track).direction === "rtl" ? -1 : 1;
  const to = index * track.clientWidth * side;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    track.scrollTo({ left: to, behavior: "instant" });
    return () => {};
  }

  const duration = STEP_MS * Math.sqrt(Math.max(1, Math.abs(to - from) / track.clientWidth));
  let frame = 0;
  let start: number | undefined;

  const land = () => {
    cancelAnimationFrame(frame);
    track.style.scrollSnapType = "";
    track.style.pointerEvents = "";
  };
  const move = (now: number) => {
    start ??= now;
    const t = Math.min(1, (now - start) / duration);
    track.scrollLeft = from + (to - from) * ease(t);
    if (t < 1) frame = requestAnimationFrame(move);
    else land();
  };

  // Snapping would pull every frame back to a slide, and a finger would fight
  // with the flight. The buttons stay in use.
  track.style.scrollSnapType = "none";
  track.style.pointerEvents = "none";
  frame = requestAnimationFrame(move);
  return land;
}
