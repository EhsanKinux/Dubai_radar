"use client";

import { Search } from "lucide-react";
import Link from "next/link";

import { Skyline } from "@/components/brand/skyline";
import { LiquidGroup } from "@/components/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/components/ui/segmented";
import { messages } from "@/i18n";
import { liquidItem } from "@/lib/liquid";
import { cn } from "@/lib/utils";

import { searchFieldId, searchHref } from "../lib/search-params";
import { listingPurposes } from "../schemas";
import { usePurposeStore } from "../store/purpose-store";

const copy = messages.home;

/**
 * The top of the home screen: the question the product answers, the buy/rent
 * switch that filters the sections below, and the way into search.
 */
export function HomeHero() {
  const purpose = usePurposeStore((state) => state.purpose);
  const setPurpose = usePurposeStore((state) => state.setPurpose);

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border bg-card px-5 pt-7 pb-24 sm:px-8 sm:pt-10 sm:pb-28">
      <h1 className="max-w-md font-display text-[2.75rem] leading-[1.02] text-balance text-foreground sm:text-6xl">
        {copy.title}
      </h1>

      <div className="relative z-10 mt-7 grid max-w-xl gap-3">
        <LiquidGroup
          role="group"
          aria-label={messages.listings.purposeLabel}
          track
          draggable
          className={cn(segmentedListClass, "justify-self-start")}
        >
          {listingPurposes.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === purpose}
              {...liquidItem(option === purpose)}
              onClick={() => setPurpose(option)}
              className={segmentedItemVariants({ selected: option === purpose })}
            >
              {messages.listings.purpose[option]}
            </button>
          ))}
        </LiquidGroup>

        {/* Looks like the search field and opens the search screen with it focused. */}
        <Link
          href={`${searchHref({ purpose })}#${searchFieldId}`}
          className="flex h-14 items-center gap-3 rounded-2xl border border-input bg-background px-4 text-muted-foreground transition-colors duration-200 hover:border-primary"
        >
          <Search aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <span className="truncate">{copy.searchPlaceholder}</span>
        </Link>
      </div>

      <Skyline className="absolute inset-x-0 bottom-0 h-20 text-raised sm:h-24" />
    </section>
  );
}

/** Shows the section for the purpose chosen in the hero and hides the other. */
export function PurposeSections({ buy, rent }: { buy: React.ReactNode; rent: React.ReactNode }) {
  const purpose = usePurposeStore((state) => state.purpose);

  return (
    <>
      <div hidden={purpose !== "buy"}>{buy}</div>
      <div hidden={purpose !== "rent"}>{rent}</div>
    </>
  );
}
