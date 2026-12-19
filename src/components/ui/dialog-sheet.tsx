"use client";

import { X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef } from "react";

import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { Button } from "./button";
import { GlassPlate } from "./glass";

/**
 * A modal panel on the native `<dialog>`: focus is trapped and restored, Esc
 * and a tap on the backdrop close it, and the rest of the page is inert, all
 * by the browser. A bottom sheet on phones, a centred panel from `lg` up.
 *
 * The panel is glass (ADR-016): Glassy UI's slab, where the page shows
 * through dimmed until text holds 4.5:1. It slides up on open and back down
 * on close (`@starting-style`), and appears in place with reduced motion.
 */
export function DialogSheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // When the route is hidden (React Activity), close instead of coming back open.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        // A stacking context for the glass plate; the plate is the surface.
        "isolate m-0 mt-auto max-h-[88dvh] w-full max-w-none flex-col overflow-hidden rounded-t-[2rem] bg-transparent p-0 text-foreground shadow-2xl shadow-black/30 open:flex",
        "lg:m-auto lg:max-w-md lg:rounded-[2rem]",
        // Slide up from the bottom edge; from `lg` up, rise a little into place.
        "translate-y-full transition-[translate,overlay,display] transition-discrete duration-300 ease-(--lg-ease-out) open:translate-y-0 starting:open:translate-y-full",
        "lg:translate-y-4 lg:starting:open:translate-y-4",
        "backdrop:bg-(--glass-scrim,rgb(0_0_0/0.45)) backdrop:opacity-0 backdrop:transition-[opacity,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        "motion-reduce:transition-none motion-reduce:backdrop:transition-none",
        className,
      )}
    >
      <GlassPlate material="sheet" />
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border/60 py-2 ps-5 pe-2">
        <h2 id={titleId} className="font-display text-[1.75rem] leading-tight">
          {title}
        </h2>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={messages.common.close}
          onClick={onClose}
          className="text-muted-foreground"
        >
          <X />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
      {footer ? <footer className="shrink-0 border-t border-border/60 px-5 pt-3 pb-safe">{footer}</footer> : null}
    </dialog>
  );
}
