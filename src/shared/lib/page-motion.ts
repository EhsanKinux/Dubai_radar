import { guestOnlyRoutes, isTabRoute, routes } from "@/shared/config/routes";

/** How one page gives way to the next: a deeper page slides over, places side by side fade. */
export type Motion = "forward" | "back" | "fade";

const isGuestPage = (path: string) => (guestOnlyRoutes as readonly string[]).includes(path);

function motionBetween(from: string, to: string): Motion {
  // Up to the page it belongs to: "Your devices" to the profile, a building in 3D to the building.
  if (from.startsWith(`${to}/`)) return "back";
  if (from === routes.forgotPassword && isGuestPage(to)) return "back";
  // Another tab, the other form, or on from signing in: not a step further in.
  if (isTabRoute(to) || (isGuestPage(from) && to !== routes.forgotPassword)) return "fade";
  return "forward";
}

/** A page that takes longer than this is not in memory: it comes without a slide, or with React's own. */
const ARRIVE_WITHIN_MS = 400;

/** Set while the history moves: by our own back button, or by the browser itself, to this page. */
let history: { by: "button" } | { by: "browser"; to: string } | undefined;
let onArrival: (() => void) | undefined;

/** How the page that is coming should move; not at all where the browser moves it itself (a swipe, its Back). */
export function nextMotion(from: string, to: string): Motion | undefined {
  if (history?.by === "button") return "back";
  // A page in memory is drawn within the event, before `followHistory` hears of it.
  if (window.event?.type === "popstate" || history?.to === to) return undefined;
  return motionBetween(from, to);
}

/** The next page is in place, though not painted yet. Called by `PageMotion`. */
export function pageArrived(): void {
  history = undefined;
  onArrival?.();
  onArrival = undefined;
}

/** Notices when the browser goes back or forward by itself, for a page that takes a moment to come. */
export function followHistory(): () => void {
  const onPopState = () => {
    if (history?.by !== "button") history = { by: "browser", to: window.location.pathname };
  };
  window.addEventListener("popstate", onPopState);
  return () => window.removeEventListener("popstate", onPopState);
}

/**
 * Slides the page away while `goBack` brings the one before. React does not
 * animate the browser's history: that page has to be there at once, with its
 * scroll position. So this asks the browser itself, and leaves out the slide
 * where the page needs loading.
 */
export function slideBack(goBack: () => void): void {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!("startViewTransition" in document) || still || !navigator.onLine) return goBack();

  history = { by: "button" };
  const transition = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const tooLate = window.setTimeout(() => {
          transition.skipTransition();
          resolve();
        }, ARRIVE_WITHIN_MS);
        onArrival = () => {
          window.clearTimeout(tooLate);
          // The browser puts the scroll position back right after the page.
          window.setTimeout(resolve, 0);
        };
        goBack();
      }),
  );
  // Skipping rejects these; the page itself has arrived or is on its way.
  transition.ready.catch(() => undefined);
  transition.finished.catch(() => undefined);
}
