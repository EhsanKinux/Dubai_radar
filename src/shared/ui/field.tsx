import { cn } from "@/shared/lib/utils";

import { Label } from "./label";

type FieldProps = {
  /** Id of the control this field labels. */
  id: string;
  label: string;
  /** Persistent helper text shown under the control. */
  hint?: string;
  /** Validation message. Replaces the hint while present. */
  error?: string;
  className?: string;
  children: React.ReactNode;
};

/** Ids the control must reference through `aria-describedby`. */
export function fieldDescriptionId(id: string) {
  return `${id}-description`;
}

/**
 * Label, control and message as one unit. The message element is always
 * rendered so screen readers announce errors when they appear.
 */
export function Field({ id, label, hint, error, className, children }: FieldProps) {
  const message = error ?? hint;

  return (
    <div className={cn("grid gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      <p
        id={fieldDescriptionId(id)}
        aria-live="polite"
        className={cn(
          "min-h-5 text-sm leading-5",
          error ? "text-destructive" : "text-muted-foreground",
          !message && "sr-only",
        )}
      >
        {message}
      </p>
    </div>
  );
}
