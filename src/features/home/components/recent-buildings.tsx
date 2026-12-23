"use client";

import { Building2 } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

import { BuildingDrawing } from "@/entities/catalogue/components/building-drawing";
import {
  followRecentBuildings,
  forgetRecentBuildings,
  recentBuildings,
} from "@/entities/catalogue/lib/recent-buildings";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { SectionHeader } from "@/shared/layout/screen";
import { Rail, RailItem } from "@/shared/ui/rail";

const copy = messages.home;

/**
 * For people who come back: the buildings they opened last, from this device.
 * The server does not know them. It sends the section with an empty row, which
 * shows only where the boot script found some (`data-recent`), so nothing moves
 * when they appear.
 */
export function RecentBuildings() {
  const buildings = useSyncExternalStore(followRecentBuildings, recentBuildings, () => null);
  if (buildings?.length === 0) return null;

  return (
    <section aria-labelledby="home-recent" className="hidden grid-cols-1 gap-1 [html[data-recent]_&]:grid">
      <SectionHeader id="home-recent" title={copy.recentTitle}>
        <button
          type="button"
          aria-label={copy.recentClearLabel}
          onClick={forgetRecentBuildings}
          className="-my-2 inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-end rounded-lg text-sm font-semibold text-muted-foreground underline-offset-4 hover:underline"
        >
          {copy.recentClear}
        </button>
      </SectionHeader>
      {/* Tall buildings rise a little above their cards. */}
      <Rail className="min-h-[6.25rem] gap-3 pt-5 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4">
        {buildings?.map((building) => (
          <RailItem key={building.id} className="w-60 lg:nth-[n+4]:hidden xl:nth-4:block">
            <Link
              href={routes.building(building.id)}
              className="relative flex h-20 items-center rounded-2xl border border-border bg-card ps-24 pe-4 pressable"
            >
              {building.shapes.length > 0 ? (
                <BuildingDrawing
                  small
                  shapes={building.shapes}
                  floors={building.floors}
                  className="absolute start-2.5 bottom-1.5 h-[5.5rem] w-[4.875rem]"
                />
              ) : (
                <Building2 aria-hidden="true" className="absolute start-8 size-7 text-muted-foreground" />
              )}
              <span className="min-w-0">
                <span className="line-clamp-2 leading-tight font-semibold text-foreground">{building.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{building.areaName}</span>
              </span>
            </Link>
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}
