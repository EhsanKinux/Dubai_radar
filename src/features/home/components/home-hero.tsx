import { Search } from "lucide-react";
import Link from "next/link";

import { buildingSearchHref, searchFieldId } from "@/entities/catalogue/lib/format";
import { Logo } from "@/shared/brand/logo";
import { messages } from "@/shared/i18n";
import { GlassPlate } from "@/shared/ui/glass";

import { skyVariables } from "../data/pictures";
import { DubaiClock } from "./dubai-clock";
import "./home-hero.css";

const copy = messages.home;

/**
 * The top of Home: Dubai's real skyline in the light of this hour, the question
 * the product answers, and the way into search. On phones the picture runs to
 * the edges of the screen, under the logo; from `lg` up it is a large picture
 * in the column. On low screens it ends above the tab bar, so that the search
 * field stays free.
 */
export function HomeHero() {
  return (
    <section
      aria-labelledby="home-title"
      className="home-hero relative isolate mx-safe-bleed mt-safe-bleed flex h-[clamp(24rem,62svh,34rem)] flex-col px-safe pt-safe text-foreground short:h-[clamp(15rem,calc(100svh-6rem),20rem)] lg:mx-0 lg:mt-0 lg:h-[30rem] lg:p-10"
    >
      <div
        aria-hidden="true"
        className="home-hero-sky absolute inset-0 -z-10 overflow-hidden rounded-b-[2rem] lg:rounded-[2rem]"
      >
        <div className="home-hero-drift">
          <div className="home-hero-picture" style={skyVariables} />
        </div>
      </div>

      <div className="flex h-11 shrink-0 items-center justify-between gap-4 lg:h-auto lg:items-start lg:justify-end">
        <Logo className="lg:hidden" />
        <DubaiClock />
      </div>

      <h1
        id="home-title"
        className="mt-3 max-w-[14.5rem] font-display text-[clamp(2.25rem,11.7vw,2.75rem)] leading-[1.02] text-balance sm:max-w-sm sm:text-6xl lg:-mt-5 lg:max-w-md lg:text-[4.25rem] short:mt-1 short:max-w-none short:text-[clamp(1.75rem,4.8vw,2.75rem)]"
      >
        {copy.title}
      </h1>

      {/* Looks like the search field and opens the search screen with it focused. */}
      <Link
        href={`${buildingSearchHref({})}#${searchFieldId}`}
        className="relative isolate mt-auto mb-5 flex h-14 w-full max-w-xl items-center gap-3 rounded-full px-5 font-medium pressable lg:mb-0"
      >
        <GlassPlate material="photo" className="home-hero-glass" />
        <Search aria-hidden="true" className="size-5 shrink-0" />
        <span className="truncate">{copy.searchPlaceholder}</span>
      </Link>
    </section>
  );
}
