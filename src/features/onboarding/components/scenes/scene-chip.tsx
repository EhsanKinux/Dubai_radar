import { cn } from "@/lib/utils";

/**
 * The label a scene pins to its subject, styled like a map callout. Kept as
 * HTML (not SVG text) so it is translated, wraps, and flips in RTL.
 */
export function SceneChip({ className, children }: { className?: string; children: string }) {
  return (
    <p
      className={cn(
        "absolute flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border border-border bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm shadow-black/10 backdrop-blur-sm",
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-signal" />
      {children}
    </p>
  );
}
