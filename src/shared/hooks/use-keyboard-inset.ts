import { useEffect, type RefObject } from "react";

/** Smaller changes are the browser's own bars coming and going. */
const KEYBOARD_MIN = 120;

/**
 * Sets `--keyboard` on an element to how much of the screen's bottom the
 * on-screen keyboard covers, while someone types in it. A panel fixed to the
 * bottom edge would otherwise lie behind the keyboard: phones do not make the
 * page smaller for it.
 */
export function useKeyboardInset(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    const element = ref.current;
    const screen = window.visualViewport;
    if (!active || !element || !screen) return;

    let inset = 0;
    const update = () => {
      const typing = element.contains(document.activeElement) && screen.scale < 1.1;
      const covered = Math.round(document.documentElement.clientHeight - screen.height - screen.offsetTop);
      const next = typing && covered > KEYBOARD_MIN ? covered : 0;
      if (next === inset) return;
      inset = next;
      element.style.setProperty("--keyboard", `${inset}px`);
      // The panel is lower now: keep the field that is typed in on screen.
      if (inset > 0) document.activeElement?.scrollIntoView({ block: "nearest" });
    };
    update();
    screen.addEventListener("resize", update);
    screen.addEventListener("scroll", update);
    return () => {
      screen.removeEventListener("resize", update);
      screen.removeEventListener("scroll", update);
      element.style.removeProperty("--keyboard");
    };
  }, [ref, active]);
}
