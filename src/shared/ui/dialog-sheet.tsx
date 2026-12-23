"use client";

import { X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { useDragDown } from "@/shared/hooks/use-drag-down";
import { useKeyboardInset } from "@/shared/hooks/use-keyboard-inset";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

import { Button } from "./button";
import { GlassPlate } from "./glass";
import { SheetGrabber } from "./sheet-grabber";

/** Longer than it slides (`duration-300` below), also on a busy phone. */
const LINGER_MS = 500;

/**
 * What a sheet held last, for as long as it slides away. Most callers drop the
 * content the moment they close, so that a form starts afresh the next time;
 * without this the sheet would collapse before it is gone.
 */
function useLingering(open: boolean, content: React.ReactNode): React.ReactNode {
  const [last, setLast] = useState<React.ReactNode>(null);
  if (open && last !== content) setLast(content);

  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setLast(null), LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  return open ? content : (last ?? content);
}

/**
 * A modal panel on the native `<dialog>`: focus is trapped and restored, Esc
 * and a tap on the backdrop close it, and the rest of the page is inert, all
 * by the browser. A bottom sheet on phones, which can also be pulled down and
 * stays above the keyboard; a centred panel from `lg` up.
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
  quiet = false,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** It comes by itself: the focus goes to its title, so that no button stands out as if chosen. */
  quiet?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const shownChildren = useLingering(open, children);
  const shownFooter = useLingering(open, footer);
  useDragDown(ref, onClose);
  useKeyboardInset(ref, open);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      if (quiet) titleRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, quiet]);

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
        "isolate m-0 mt-auto mb-(--keyboard,0px) max-h-[calc(88dvh-var(--keyboard,0px))] w-full max-w-none flex-col overflow-hidden rounded-t-[2rem] bg-transparent p-0 text-foreground shadow-2xl shadow-black/30 open:flex",
        "lg:m-auto lg:max-w-md lg:rounded-[2rem]",
        // Slide up from the bottom edge; from `lg` up, rise a little into place.
        "translate-y-full transition-[translate,overlay,display] transition-discrete duration-300 ease-(--lg-ease-out) open:translate-y-0 starting:open:translate-y-full",
        "lg:translate-y-4 lg:starting:open:translate-y-4",
        "backdrop:bg-(--glass-scrim,rgb(0_0_0/0.45)) backdrop:opacity-0 backdrop:transition-[opacity,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        "motion-reduce:transition-none motion-reduce:backdrop:transition-none",
        // On its way out it is only a picture.
        "pointer-events-none open:pointer-events-auto",
        className,
      )}
    >
      <GlassPlate material="sheet" />
      {/* A drag that starts here is always the sheet's: the browser does not scroll. */}
      <header className="relative flex shrink-0 touch-none items-center justify-between gap-4 border-b border-border/60 pt-4 pb-2 ps-5 pe-2 lg:pt-2">
        <SheetGrabber className="absolute inset-x-0 top-1.5" />
        <h2 ref={titleRef} id={titleId} tabIndex={-1} className="font-display text-[1.75rem] leading-tight outline-none">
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
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{shownChildren}</div>
      {shownFooter ? (
        <footer className="shrink-0 border-t border-border/60 px-5 pt-3 pb-safe">{shownFooter}</footer>
      ) : null}
    </dialog>
  );
}
