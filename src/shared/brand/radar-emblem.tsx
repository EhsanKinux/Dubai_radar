import { cn } from "@/shared/lib/utils";

import { LogoMark } from "./logo-mark";

/* Delays are timed so each blip flares as the 3.6s sweep passes over it. */
const blips = [
  { top: "24%", left: "66%", delay: "0.03s" },
  { top: "62%", left: "78%", delay: "0.84s" },
  { top: "71%", left: "27%", delay: "1.99s" },
  { top: "33%", left: "21%", delay: "2.71s" },
] as const;

/**
 * The brand's signature: a radar disc sweeping over the mark. Always rendered
 * in brand colours (it sits on night navy in both themes).
 */
export function RadarEmblem({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative size-60", className)}>
      <svg viewBox="0 0 240 240" fill="none" className="absolute inset-0 size-full text-brand-sand">
        <circle cx="120" cy="120" r="118" stroke="currentColor" strokeOpacity="0.16" />
        <circle cx="120" cy="120" r="82" stroke="currentColor" strokeOpacity="0.2" />
        <circle cx="120" cy="120" r="46" stroke="currentColor" strokeOpacity="0.26" />
        <path d="M120 2v236M2 120h236" stroke="currentColor" strokeOpacity="0.1" />
      </svg>

      <div className="radar-sweep absolute inset-0 animate-radar-sweep rounded-full" />

      {blips.map((blip) => (
        <span
          key={blip.delay}
          className="absolute size-1.5 animate-radar-blip rounded-full bg-brand-teal"
          style={{ top: blip.top, left: blip.left, animationDelay: blip.delay }}
        />
      ))}

      <div className="absolute inset-0 grid place-items-center">
        <div className="grid size-20 place-items-center rounded-full bg-brand-night ring-1 ring-brand-sand/25">
          <LogoMark className="size-12" />
        </div>
      </div>
    </div>
  );
}
