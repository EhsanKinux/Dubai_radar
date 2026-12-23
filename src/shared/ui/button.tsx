import { Slot } from "@radix-ui/react-slot";

import { GlassButton, type ButtonVariant as GlassVariant } from "@/shared/glassyui/glass-button";
import { cn } from "@/shared/lib/utils";

/**
 * - `default`: the one main action on a screen. Sand glass: Glassy UI's
 *   prominent button, tinted by `--glass-prominent-tint`.
 * - `secondary`: clear glass with a lit rim (Glassy's primary button).
 * - `ghost`: no glass until pressed (Glassy's ghost button).
 * - `link`: inline text, not glass.
 */
type ButtonVariant = "default" | "secondary" | "ghost" | "link";
type ButtonSize = "default" | "sm" | "icon";

const glassVariant: Record<Exclude<ButtonVariant, "link">, GlassVariant> = {
  default: "prominent",
  secondary: "primary",
  ghost: "ghost",
};

// 48px by default: comfortably above the 44px minimum touch target. Glassy's
// own padding is replaced; the height is fixed, so vertical padding is 0.
const sizeClass: Record<ButtonSize, string> = {
  default: "h-12 px-6 py-0 text-base",
  sm: "h-11 px-5 py-0 text-sm",
  icon: "size-11 p-0",
};

const shared = [
  "shrink-0 gap-2 font-semibold whitespace-nowrap select-none",
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
];

type ButtonProps = React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Render the child element (e.g. a `Link`) with button styling. */
  asChild?: boolean;
};

/**
 * The app's button (ADR-016): Glassy UI's glass button, so a press sets the
 * slab down, lights it from the fingertip and springs back. Glass buttons are
 * capsules; give them no radius of their own.
 */
function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: ButtonProps) {
  if (variant === "link") {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        data-slot="button"
        className={cn(
          shared,
          "inline-flex items-center justify-center rounded-xl text-primary underline-offset-4 hover:underline",
          "disabled:pointer-events-none disabled:opacity-50",
          sizeClass[size],
          className,
        )}
        {...props}
      />
    );
  }

  return (
    <GlassButton
      data-slot="button"
      variant={glassVariant[variant]}
      asChild={asChild}
      className={cn(shared, sizeClass[size], className)}
      {...props}
    />
  );
}

export { Button };
