"use client";

import { Box, Building2, ChevronRight, X } from "lucide-react";
import Link from "next/link";

import { StatTile } from "@/entities/catalogue/components/building-market";
import type { Building } from "@/entities/catalogue/types";
import type { Market } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

import type { Block } from "../lib/site";

const copy = messages.district3d;

export interface DistrictArea {
  id: string;
  name: string;
  market: Market;
}

export interface Selected {
  block: Block | null;
  building: Building | null;
}

/** A building with a name, for the list. */
export interface Named extends Selected {
  name: string;
}

const statusStyles = {
  recorded: "bg-primary text-primary-foreground",
  approximate: "bg-secondary text-secondary-foreground",
  planned: "border border-border text-foreground",
} as const;

function SelectedBuilding({ block, building, onClose }: Selected & { onClose: () => void }) {
  const status = block?.status ?? "recorded";
  // A project can have several towers: the picked one speaks for itself.
  const height = block?.height ?? building?.heightMetres;
  const floors = block?.floors ?? building?.floors;
  const place = block?.place ?? "district";
  const generic = status === "planned" ? copy.selected.planned : copy.selected.unnamed;
  const name = building?.name ?? block?.name ?? generic[place];
  const facts = [
    building?.areaName,
    floors ? copy.selected.floors(floors) : null,
    height ? copy.selected.height(height) : null,
  ].filter(Boolean);

  return (
    <section aria-label={name} className="grid gap-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1" aria-live="polite">
          <h2 className="font-display text-[1.75rem] leading-tight text-balance text-foreground">{name}</h2>
          {facts.length > 0 ? <p className="mt-1 text-sm text-muted-foreground">{facts.join(" · ")}</p> : null}
        </div>
        <Button type="button" variant="secondary" size="icon" aria-label={copy.selected.close} onClick={onClose}>
          <X />
        </Button>
      </div>
      {building ? (
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href={routes.building(building.id)}>
              <Building2 />
              {copy.selected.details}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={routes.building3d(building.id)}>
              <Box />
              {messages.building3d.open}
            </Link>
          </Button>
        </div>
      ) : null}
      {block ? (
        <div>
          <span className={cn("inline-block rounded-full px-3 py-1 text-xs font-semibold", statusStyles[status])}>
            {copy.selected.status[status]}
          </span>
          <p className="mt-2 text-sm text-pretty text-muted-foreground">{copy.selected.explain[status]}</p>
        </div>
      ) : null}
    </section>
  );
}

function Buildings({ named, onShow }: { named: Named[]; onShow: (item: Named) => void }) {
  return (
    <section aria-labelledby="district-buildings">
      <h2 id="district-buildings" className="font-semibold text-foreground">
        {copy.buildingsTitle}
      </h2>
      {named.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{copy.noBuildings}</p>
      ) : (
        <ul className="mt-1 divide-y divide-border">
          {named.map((item) => {
            const floors = item.block?.floors ?? item.building?.floors;
            return (
              <li key={item.name}>
                <button
                  type="button"
                  aria-label={copy.selected.show(item.name)}
                  onClick={() => onShow(item)}
                  className="flex min-h-12 w-full items-center gap-3 py-2 text-start"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-foreground">{item.name}</span>
                    {floors ? (
                      <span className="block text-xs text-muted-foreground">{copy.selected.floors(floors)}</span>
                    ) : null}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Prices({ areas }: { areas: DistrictArea[] }) {
  const priced = areas.filter(({ market }) => market.buy || market.rent);
  return (
    <section aria-labelledby="district-prices" className="grid gap-3">
      <h2 id="district-prices" className="font-semibold text-foreground">
        {copy.marketTitle}
      </h2>
      {priced.length === 0 ? <p className="text-sm text-muted-foreground">{copy.noMarket}</p> : null}
      {priced.map(({ id, name, market }) => (
        <div key={id} className="grid gap-2">
          <h3 className="text-sm text-foreground">{name}</h3>
          {market.buy ? <StatTile label={messages.catalogue.medianSale} stats={market.buy} /> : null}
          {market.rent ? <StatTile label={messages.catalogue.medianRent} stats={market.rent} /> : null}
        </div>
      ))}
    </section>
  );
}

/** Everything the model shows, as text: the picked building, the named buildings, prices, and what is real. */
export function DistrictPanel({
  selected,
  named,
  areas,
  onShow,
  onClose,
}: {
  selected: Selected | null;
  named: Named[];
  areas: DistrictArea[];
  onShow: (item: Named) => void;
  onClose: () => void;
}) {
  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[inherit] p-4 pb-safe">
      <div className="grid gap-6">
        {selected ? (
          <SelectedBuilding {...selected} onClose={onClose} />
        ) : (
          <div>
            <p className="font-semibold text-pretty text-foreground">{copy.planNote}</p>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">{copy.tapHint}</p>
          </div>
        )}
        <Buildings named={named} onShow={onShow} />
        <Prices areas={areas} />
        <section aria-labelledby="district-about" className="grid gap-2 text-sm text-pretty text-muted-foreground">
          <h2 id="district-about" className="font-semibold text-foreground">
            {copy.about.title}
          </h2>
          <p>{copy.about.real}</p>
          <p>{copy.about.approximate}</p>
          <p>{copy.about.planned}</p>
          <p>{copy.about.illustrative}</p>
          <p className="text-xs">{copy.about.attribution}</p>
        </section>
      </div>
    </div>
  );
}
