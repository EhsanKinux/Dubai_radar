import { RadarEmblem } from "@/components/brand/radar-emblem";
import { Skyline } from "@/components/brand/skyline";
import { messages } from "@/i18n";

/**
 * Launch screen. Rendered on the server inside the root layout so it is part
 * of the first paint; visibility is controlled by `data-splash` on <html>
 * (see `globals.css`, the boot script and `SplashController`).
 *
 * Always night navy, in both themes: it has to match the manifest's
 * `background_color`, which the OS shows before the page exists.
 */
export function SplashScreen() {
  return (
    <div aria-hidden="true" className="splash place-items-center overflow-hidden">
      <div className="relative z-10 flex flex-col items-center gap-9 px-6 pb-16">
        <RadarEmblem />
        <div className="text-center">
          <p className="animate-rise font-display text-5xl leading-none text-brand-ivory [animation-delay:150ms]">
            {messages.app.name}
          </p>
          <p className="mt-4 animate-rise text-xs tracking-[0.28em] text-brand-mist tabular-nums [animation-delay:350ms]">
            {messages.app.coordinates}
          </p>
        </div>
      </div>
      <Skyline className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl text-brand-night-raised" />
    </div>
  );
}
