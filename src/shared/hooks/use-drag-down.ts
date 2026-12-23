import { useEffect, useEffectEvent, type RefObject } from "react";

/** Pulled down by this much of its height, or let go at this speed (px per ms), a sheet closes. */
const CLOSE_AT = 0.3;
const FLICK_SPEED = 0.4;
const FLICK_MIN = 24;
/** Less than this is a finger resting, not a drag. */
const SLOP = 4;
/** The speed is that of the last moment, not of the whole drag. */
const SPEED_OVER_MS = 100;
const LEAVE_MS = 220;

/** From this width a sheet stands beside or over the page, not at the bottom edge. */
const WIDE = "(min-width: 64rem)";
/** Controls that are dragged themselves. */
const OWN_DRAG = "input, textarea, select, [role='slider']";

/**
 * Lets a finger pull a bottom sheet down to close it, as phones do. The sheet
 * follows the finger from anywhere on it, as long as what is under the finger is
 * scrolled to its top, and springs back when let go early. Never the only way:
 * the sheet keeps its close button.
 *
 * `leave`: the sheet has no closing movement of its own, so this moves it out
 * before calling `onClose`.
 */
export function useDragDown(
  sheetRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  { leave = false }: { leave?: boolean } = {},
): void {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;

    let start: { x: number; y: number } | null = null;
    let dragging = false;
    let moved = 0;
    let trail: { y: number; at: number }[] = [];
    let leaving: number | undefined;

    const onStart = (event: TouchEvent) => {
      start = null;
      dragging = false;
      if (event.touches.length !== 1 || leaving !== undefined || window.matchMedia(WIDE).matches) return;
      const target = event.target as Element;
      if (target.closest(OWN_DRAG)) return;
      for (let node: Element | null = target; node && node !== sheet.parentElement; node = node.parentElement) {
        if (node.scrollTop > 0) return;
      }
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    };

    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const { clientX, clientY } = event.touches[0];
      const down = clientY - start.y;
      if (!dragging) {
        const aside = Math.abs(clientX - start.x);
        // Upwards and sideways the browser scrolls; what it has begun it keeps.
        if (down < aside || !event.cancelable) {
          start = null;
          return;
        }
        // The browser decides by the first movement: hold it back while in doubt.
        event.preventDefault();
        if (down < SLOP) return;
        dragging = true;
        trail = [];
        sheet.style.transition = "none";
      }
      event.preventDefault();
      moved = Math.max(0, down - SLOP);
      trail = [...trail.filter(({ at }) => event.timeStamp - at < SPEED_OVER_MS), { y: clientY, at: event.timeStamp }];
      sheet.style.translate = `0 ${moved}px`;
    };

    const settle = () => {
      sheet.style.transition = "";
      sheet.style.translate = "";
    };

    const onEnd = (event: TouchEvent) => {
      start = null;
      if (!dragging) return;
      dragging = false;
      const [first] = trail;
      const last = trail.at(-1);
      const speed = first && last && last.at > first.at ? (last.y - first.y) / (last.at - first.at) : 0;
      // A finger that rested before it let go does not flick.
      const flicked = speed > FLICK_SPEED && moved > FLICK_MIN && last !== undefined && event.timeStamp - last.at < SPEED_OVER_MS;
      const closes = event.type === "touchend" && (flicked || moved > sheet.offsetHeight * CLOSE_AT);

      if (!closes || !leave || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // Where the finger left it is where the sheet's own transition begins.
        settle();
        if (closes) close();
        return;
      }
      sheet.style.transition = `translate ${LEAVE_MS}ms ease-in`;
      sheet.style.translate = "0 calc(100% + 8rem)";
      leaving = window.setTimeout(() => {
        leaving = undefined;
        close();
        settle();
      }, LEAVE_MS);
    };

    sheet.addEventListener("touchstart", onStart, { passive: true });
    // Not passive: while the sheet moves, nothing under it may scroll.
    sheet.addEventListener("touchmove", onMove, { passive: false });
    sheet.addEventListener("touchend", onEnd);
    sheet.addEventListener("touchcancel", onEnd);
    return () => {
      window.clearTimeout(leaving);
      settle();
      sheet.removeEventListener("touchstart", onStart);
      sheet.removeEventListener("touchmove", onMove);
      sheet.removeEventListener("touchend", onEnd);
      sheet.removeEventListener("touchcancel", onEnd);
    };
  }, [sheetRef, leave]);
}
