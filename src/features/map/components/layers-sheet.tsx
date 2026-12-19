"use client";

import { GlassSwitch } from "@/components/glassyui/glass-switch";
import { Button } from "@/components/ui/button";
import { chipVariants } from "@/components/ui/chip";
import { DialogSheet } from "@/components/ui/dialog-sheet";
import { LiquidGroup } from "@/components/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/components/ui/segmented";
import { formatBedrooms } from "@/features/listings/lib/format";
import { maxBedroomsFilter, propertyTypes } from "@/features/listings/schemas";
import type { SearchFilters } from "@/features/listings/types";
import { messages } from "@/i18n";
import { liquidItem } from "@/lib/liquid";
import { cn } from "@/lib/utils";

import { useMapLayersStore } from "../store/map-layers-store";
import { amenityCategories, listingModes } from "../types";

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

/** Layers, the listing display mode and the home filters, in one sheet. */
export function LayersSheet({
  open,
  onClose,
  filters,
  onFiltersChange,
}: {
  open: boolean;
  onClose: () => void;
  filters: SearchFilters;
  onFiltersChange: (filters: SearchFilters) => void;
}) {
  const layers = useMapLayersStore();
  const bedroomCounts = Array.from({ length: maxBedroomsFilter + 1 }, (_, count) => count);

  return (
    <DialogSheet
      open={open}
      onClose={onClose}
      title={copy.title}
      footer={
        <Button type="button" className="w-full" onClick={onClose}>
          {copy.done}
        </Button>
      }
    >
      <div className="grid gap-7">
        <Section title={copy.showTitle}>
          <LiquidGroup
            role="group"
            aria-label={copy.showTitle}
            track
            draggable
            className={cn(segmentedListClass, "w-full")}
          >
            {listingModes.map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={layers.mode === mode}
                {...liquidItem(layers.mode === mode)}
                onClick={() => layers.setMode(mode)}
                className={segmentedItemVariants({ selected: layers.mode === mode })}
              >
                {copy.modes[mode]}
              </button>
            ))}
          </LiquidGroup>
          <p className="text-sm text-pretty text-muted-foreground">{copy.modeHelp[layers.mode]}</p>
        </Section>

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
