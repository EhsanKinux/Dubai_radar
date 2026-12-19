import Link from "next/link";

import { chipVariants } from "@/components/ui/chip";
import { LiquidGroup } from "@/components/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/components/ui/segmented";
import { messages } from "@/i18n";
import { liquidItem } from "@/lib/liquid";
import { cn } from "@/lib/utils";

import { formatBedrooms } from "../lib/format";
import { searchHref } from "../lib/search-params";
import { listingPurposes, maxBedroomsFilter, propertyTypes } from "../schemas";
import type { AreaSummary, SearchFilters } from "../types";

const copy = messages.search.filters;

interface Option {
  label: string;
  /** The filters this option leads to. */
  next: SearchFilters;
  selected: boolean;
}

/**
 * Every filter is a link to the same screen with one value changed, so the
 * state lives in the URL: it can be shared, survives a reload, and needs no
 * client code. Links replace the history entry, so Back leaves search rather
 * than stepping through each tap.
 */
export function SearchFilters({ filters, areas }: { filters: SearchFilters; areas: AreaSummary[] }) {
  const areaOptions: Option[] = [
    { label: copy.anyArea, next: { ...filters, area: undefined }, selected: !filters.area },
    ...areas.map((area) => ({
      label: area.name,
      next: { ...filters, area: area.id },
      selected: filters.area === area.id,
    })),
  ];

  const typeOptions: Option[] = [
    { label: copy.anyType, next: { ...filters, type: undefined }, selected: !filters.type },
    ...propertyTypes.map((type) => ({
      label: messages.listings.types[type],
      next: { ...filters, type },
      selected: filters.type === type,
    })),
  ];

  const bedroomCounts = Array.from({ length: maxBedroomsFilter + 1 }, (_, count) => count);
  const bedroomOptions: Option[] = [
    {
      label: copy.anyBedrooms,
      next: { ...filters, bedrooms: undefined },
      selected: filters.bedrooms === undefined,
    },
    ...bedroomCounts.map((count) => ({
      label: count === maxBedroomsFilter ? copy.bedroomsOrMore(count) : formatBedrooms(count),
      next: { ...filters, bedrooms: count },
      selected: filters.bedrooms === count,
    })),
  ];

  return (
    <div className="grid gap-3">
      <LiquidGroup
        role="group"
        aria-label={messages.listings.purposeLabel}
        track
        draggable
        className={cn(segmentedListClass, "justify-self-start")}
      >
        {listingPurposes.map((purpose) => (
          <Link
            key={purpose}
            href={searchHref({ ...filters, purpose })}
            replace
            scroll={false}
            aria-current={purpose === filters.purpose ? "true" : undefined}
            {...liquidItem(purpose === filters.purpose)}
            className={segmentedItemVariants({ selected: purpose === filters.purpose })}
          >
            {messages.listings.purpose[purpose]}
          </Link>
        ))}
      </LiquidGroup>

      <ChipRow label={copy.area} options={areaOptions} />
      <ChipRow label={copy.type} options={typeOptions} />
      <ChipRow label={copy.bedrooms} options={bedroomOptions} />
    </div>
  );
}

/**
 * One filter as a swipeable row of chips, with the glass droplet on the
 * chosen one. Not draggable: the row scrolls sideways. The label is for
 * assistive tech.
 */
function ChipRow({ label, options }: { label: string; options: Option[] }) {
  return (
    <LiquidGroup
      as="ul"
      aria-label={label}
      className="mx-safe-bleed flex gap-2 scrollbar-none overflow-x-auto overscroll-x-contain px-safe lg:mx-0 lg:flex-wrap lg:px-0"
    >
      {options.map((option) => (
        <li key={option.label} className="shrink-0">
          <Link
            href={searchHref(option.next)}
            replace
            scroll={false}
            aria-current={option.selected ? "true" : undefined}
            {...liquidItem(option.selected)}
            className={chipVariants({ selected: option.selected })}
          >
            {option.label}
          </Link>
        </li>
      ))}
    </LiquidGroup>
  );
}
