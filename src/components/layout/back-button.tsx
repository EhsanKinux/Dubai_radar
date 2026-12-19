"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

/** The part of the Navigation API used here; not in TypeScript's DOM types yet. */
type NavigationLike = { currentEntry?: { index: number } | null };

/**
 * Goes back to the screen the visitor came from, keeping its scroll position
 * and state. If this page was opened directly (a shared link, a new tab)
 * there is nothing to go back to, so it links to `fallbackHref` instead.
 */
export function BackButton({
  fallbackHref,
  className,
}: {
  fallbackHref: string;
  className?: string;
}) {
  const router = useRouter();

  function goBack(event: React.MouseEvent) {
    // Entries are same-origin only, so an index above zero means the previous
    // page is ours. Without the API the link's own navigation is the fallback.
    const navigation = (window as { navigation?: NavigationLike }).navigation;
    if ((navigation?.currentEntry?.index ?? 0) > 0) {
      event.preventDefault();
      router.back();
    }
  }

  return (
    <Button asChild variant="ghost" size="icon" className={cn("-ms-2.5", className)}>
      <Link href={fallbackHref} aria-label={messages.common.back} onClick={goBack}>
        <ArrowLeft className="rtl:rotate-180" />
      </Link>
    </Button>
  );
}
