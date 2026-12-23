import { Box } from "lucide-react";
import Link from "next/link";

import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

const copy = messages.plus;

/**
 * Invitation to the paid plan. Pins the dark theme so it reads as the same
 * night-and-sand object in both themes.
 */
export function PlusBanner({ className }: { className?: string }) {
  return (
    <section
      data-theme="dark"
      aria-labelledby="plus-banner-title"
      className={cn(
        "flex flex-col gap-5 rounded-3xl border border-primary/30 bg-background p-5 text-foreground sm:flex-row sm:items-center sm:justify-between sm:p-7",
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Box aria-hidden="true" className="size-6" />
        </div>
        <div>
          <p className="text-sm font-semibold text-primary">{copy.name}</p>
          <h2 id="plus-banner-title" className="mt-1 font-display text-[1.75rem] leading-tight">
            {copy.bannerTitle}
          </h2>
          <p className="mt-1 max-w-md text-sm text-pretty text-muted-foreground">
            {copy.bannerBody}
          </p>
        </div>
      </div>
      <Button asChild className="shrink-0">
        <Link href={routes.plus}>{copy.seePlans}</Link>
      </Button>
    </section>
  );
}
