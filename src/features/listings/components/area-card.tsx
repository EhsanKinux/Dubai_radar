"use client";

import Link from "next/link";

import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { searchHref } from "../lib/search-params";
import { usePurposeStore } from "../store/purpose-store";
import type { AreaSummary } from "../types";
import { ListingPhoto } from "./listing-photo";

/**
 * A neighbourhood tile. Opens the search screen filtered to that area, for
 * whichever of buy or rent is chosen on the home screen.
 */
export function AreaCard({ area, className }: { area: AreaSummary; className?: string }) {
  const purpose = usePurposeStore((state) => state.purpose);

  return (
    <Link
      href={searchHref({ area: area.id, purpose })}
      className={cn(
        "relative block aspect-[4/5] overflow-hidden rounded-2xl bg-brand-night-raised",
        className,
      )}
    >
      <ListingPhoto photo={area.photo} sizes="(min-width: 1024px) 180px, 168px" />
      {/* Keeps the label readable whatever the photo is. */}
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-brand-night/90 via-brand-night/15 to-transparent"
      />
      <span className="absolute inset-x-3 bottom-3 text-brand-ivory">
        <span className="block leading-tight font-semibold">{area.name}</span>
        <span className="mt-0.5 block text-sm text-brand-ivory/80">
          {messages.listings.homeCount(area.homeCount)}
        </span>
      </span>
    </Link>
  );
}
