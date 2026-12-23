"use client";

import { Share2 } from "lucide-react";

import { messages } from "@/shared/i18n";
import { sharePage } from "@/shared/lib/share";

import { Button } from "./button";

/** Passes on the page someone is looking at: `path`, not the address bar, which may hold more. */
export function ShareButton({ title, path, className }: { title: string; path: string; className?: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={messages.share.label(title)}
      onClick={() => void sharePage({ title, path })}
      className={className}
    >
      <Share2 />
    </Button>
  );
}
