import { X, type LucideIcon } from "lucide-react";

import { messages } from "@/shared/i18n";

import { Button } from "./button";
import { GlassPlate } from "./glass";

/**
 * Where short messages appear, above the tab bar. Keep it on the page while it
 * is empty: screen readers announce what comes into it, not the area itself.
 */
export function NoticeArea({ children }: { children?: React.ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--overlay-bottom,0px)+0.75rem)] z-50 flex justify-center px-safe pb-safe"
    >
      {children}
    </div>
  );
}

/** One short message, with what can be done about it beside it. */
export function Notice({
  icon: Icon,
  message,
  onDismiss,
  children,
}: {
  icon: LucideIcon;
  message: string;
  onDismiss: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="pointer-events-auto relative isolate flex w-full max-w-sm animate-rise-glass items-center gap-3 rounded-2xl py-2 ps-4 pe-2">
      <GlassPlate material="overlay" />
      <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-sm font-medium text-pretty text-foreground">{message}</p>
      {children}
      <Button type="button" variant="ghost" size="icon" aria-label={messages.notices.dismiss} onClick={onDismiss}>
        <X />
      </Button>
    </div>
  );
}
