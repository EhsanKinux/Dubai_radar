import { useEffect, useEffectEvent } from "react";

/** Chrome's way to hear the phone's back gesture; not in TypeScript's DOM types yet. */
interface CloseWatcherLike {
  onclose: (() => void) | null;
  destroy(): void;
}

/**
 * Closes something that lies over the page without being a `<dialog>`, when
 * someone uses Android's back gesture or presses Esc. Without this the gesture
 * leaves the page.
 */
export function useCloseRequest(onClose: () => void): void {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const { CloseWatcher } = window as { CloseWatcher?: new () => CloseWatcherLike };
    if (CloseWatcher) {
      const watcher = new CloseWatcher();
      watcher.onclose = () => close();
      return () => watcher.destroy();
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
