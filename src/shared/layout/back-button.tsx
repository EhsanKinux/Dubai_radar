"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { messages } from "@/shared/i18n";
import { slideBack } from "@/shared/lib/page-motion";
import { hasPreviousPage } from "@/shared/lib/previous-page";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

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
    // The link's own navigation is the fallback.
    if (!hasPreviousPage()) return;
    event.preventDefault();
    slideBack(() => router.back());
  }

  return (
    <Button asChild variant="ghost" size="icon" className={cn("-ms-2.5", className)}>
      <Link href={fallbackHref} aria-label={messages.common.back} onClick={goBack}>
        <ArrowLeft className="rtl:rotate-180" />
      </Link>
    </Button>
  );
}
