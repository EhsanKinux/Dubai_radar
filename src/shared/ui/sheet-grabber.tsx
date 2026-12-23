import { cn } from "@/shared/lib/utils";

/**
 * The small bar at the top of a bottom sheet, which says it can be pulled down
 * (`useDragDown`). Not a control of its own: the close button does the same.
 */
export function SheetGrabber({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("mx-auto block h-1 w-9 shrink-0 rounded-full bg-foreground/25 lg:hidden", className)}
    />
  );
}
