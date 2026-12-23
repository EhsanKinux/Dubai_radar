"use client";

import { formatBedrooms } from "@/entities/listings/lib/format";
import { maxBedroomsFilter, propertyTypes } from "@/entities/listings/schemas";
import type { SearchFilters } from "@/entities/listings/types";
import { GlassSwitch } from "@/shared/glassyui/glass-switch";
import { messages } from "@/shared/i18n";
import { liquidItem } from "@/shared/lib/liquid";
import { Button } from "@/shared/ui/button";
import { chipVariants } from "@/shared/ui/chip";
import { DialogSheet } from "@/shared/ui/dialog-sheet";
import { LiquidGroup } from "@/shared/ui/liquid-group";

import { useMapLayersStore } from "../store/map-layers-store";
import { amenityCategories } from "../types";

const copy = messages.map.layers;
const filterCopy = messages.search.filters;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  // The whole row is the touch target: the label hands its taps to the switch,
  // and names it. Glassy UI's switch: its knob turns to glass under a finger.
  return (
    <label className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 font-semibold text-foreground">
      {label}
      <GlassSwitch checked={checked} onCheckedChange={onChange} className="shrink-0" />
    </label>
  );
}

/** What else the map draws and, once homes are listed, which homes: in one sheet. */
export function LayersSheet({
  open,
  onClose,
  hasHomes,
  filters,
  onFiltersChange,
}: {
  open: boolean;
  onClose: () => void;
  hasHomes: boolean;
  filters: SearchFilters;
  onFiltersChange: (filters: SearchFilters) => void;
}) {
  const layers = useMapLayersStore();
  const bedroomCounts = Array.from({ length: maxBedroomsFilter + 1 }, (_, count) => count);

  return (
    <DialogSheet
      open={open}
      onClose={onClose}
      title={copy.open(hasHomes)}
      footer={
        <Button type="button" className="w-full" onClick={onClose}>
          {copy.done}
        </Button>
      }
    >
      <div className="grid gap-7">
        {hasHomes ? (
          <Section title={copy.homesTitle}>
            {/* Single-choice rows: the glass droplet marks the choice. */}
            <LiquidGroup as="ul" aria-label={filterCopy.type} className="flex flex-wrap gap-2">
              {[undefined, ...propertyTypes].map((type) => (
                <li key={type ?? "any"}>
                  <button
                    type="button"
                    aria-pressed={filters.type === type}
                    {...liquidItem(filters.type === type)}
                    onClick={() => onFiltersChange({ ...filters, type })}
                    className={chipVariants({ selected: filters.type === type })}
                  >
                    {type ? messages.listings.types[type] : filterCopy.anyType}
                  </button>
                </li>
              ))}
            </LiquidGroup>
            <LiquidGroup as="ul" aria-label={filterCopy.bedrooms} className="flex flex-wrap gap-2">
              {[undefined, ...bedroomCounts].map((count) => (
                <li key={count ?? "any"}>
                  <button
                    type="button"
                    aria-pressed={filters.bedrooms === count}
                    {...liquidItem(filters.bedrooms === count)}
                    onClick={() => onFiltersChange({ ...filters, bedrooms: count })}
                    className={chipVariants({ selected: filters.bedrooms === count })}
                  >
                    {count === undefined
                      ? filterCopy.anyBedrooms
                      : count === maxBedroomsFilter
                        ? filterCopy.bedroomsOrMore(count)
                        : formatBedrooms(count)}
                  </button>
                </li>
              ))}
            </LiquidGroup>
          </Section>
        ) : null}

        <Section title={copy.onMapTitle}>
          <div className="divide-y divide-border">
            <SwitchRow label={copy.buildings3d} checked={layers.buildings3d} onChange={layers.setBuildings3d} />
            <SwitchRow label={copy.communities} checked={layers.communities} onChange={layers.setCommunities} />
          </div>
        </Section>

        <Section title={copy.nearbyTitle}>
          <ul className="flex flex-wrap gap-2">
            {amenityCategories.map((category) => {
              const on = layers.amenities.includes(category);
              return (
                <li key={category}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => layers.toggleAmenity(category)}
                    className={chipVariants({ selected: on })}
                  >
                    {copy.amenities[category]}
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      </div>
    </DialogSheet>
  );
}
