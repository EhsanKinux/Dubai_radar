import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

import { LogoMark } from "./logo-mark";

/** Mark plus wordmark. Use `LogoMark` alone where space is tight. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="size-8 text-primary" />
      <span className="font-display text-[1.375rem] leading-none text-foreground">
        {messages.app.name}
      </span>
    </span>
  );
}
