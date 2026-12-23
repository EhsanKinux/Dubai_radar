import { cn } from "@/shared/lib/utils";

/**
 * A horizontal, swipeable row that runs to the screen edges on phones (native
 * scroll-snap, so it keeps the platform's momentum). From `lg` up it stops
 * scrolling and lays out as a grid; pass the column classes in `className`.
 */
export function Rail({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "mx-safe-bleed flex snap-x snap-mandatory scroll-px-safe gap-4 scrollbar-none overflow-x-auto overscroll-x-contain px-safe",
        "lg:mx-0 lg:grid lg:gap-6 lg:overflow-visible lg:px-0",
        className,
      )}
      {...props}
    />
  );
}

export function RailItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li className={cn("shrink-0 snap-start lg:w-auto", className)} {...props} />;
}
