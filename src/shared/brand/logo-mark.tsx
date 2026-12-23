import { cn } from "@/shared/lib/utils";

/**
 * The mark: a stepped spire inside two radar rings, with one live blip.
 * Geometry is shared with the app icon (`scripts/generate-icons.mjs`).
 */
export function LogoMark({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 text-brand-sand", className)}
      {...props}
    >
      <circle cx="24" cy="29" r="18" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.25" />
      <circle cx="24" cy="29" r="11" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.25" />
      <path
        fill="currentColor"
        d="M24 4l1.2 11h1.5l.6 8h1.8l.8 11H18.1l.8-11h1.8l.6-8h1.5L24 4z"
      />
      <circle cx="36" cy="19" r="2" fill="var(--brand-teal)" />
    </svg>
  );
}
