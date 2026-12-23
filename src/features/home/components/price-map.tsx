"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { buildingSearchHref, formatPerSqft } from "@/entities/catalogue/lib/format";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

import { mapNames, mapViews, type PricedCommunity } from "../lib/price-map";
import dubai from "../pictures/dubai.svg";
import "./price-map.css";

const copy = messages.home.areasMap;

/** How near a finger or the mouse must come to a community to mean it, in pixels. */
const REACH = { finger: 26, mouse: 11 };
/** A dot or a small community this near is meant, and not the large one it lies on. */
const ON_IT = 11;

const viewStyle = Object.fromEntries(
  Object.entries(mapViews).flatMap(([layout, { x, y, zoom, turn }]) => [
    [`--${layout}-zoom`, zoom],
    [`--${layout}-turn`, `${turn}deg`],
    [`--${layout}-x`, `${-x}px`],
    [`--${layout}-y`, `${-y}px`],
  ]),
) as React.CSSProperties;

/** Its colour, and when it comes in: from the south-west to the north-east. */
const tintStyle = ({ level, wide }: PricedCommunity) =>
  ({ "--level": level, "--late": Math.round(Math.min(Math.max(wide[0] + 50, 0), 100) * 6) }) as React.CSSProperties;

/** Where something stands on the picture, in each layout. */
const placeStyle = (tall: PricedCommunity["tall"], wide: PricedCommunity["wide"]) =>
  ({
    "--tall-left": tall[0],
    "--tall-top": tall[1],
    "--wide-left": wide[0],
    "--wide-top": wide[1],
  }) as React.CSSProperties;

/**
 * Dubai's communities in the colour of their prices. With a mouse, the one under
 * it is described and a click opens it. A finger picks first, the nearest when
 * it lands between small ones, and opens with the card or a second tap. The
 * drawing says nothing to the keyboard and to screen readers: the communities
 * with the most sales are in the list below it, and all of them in the search.
 */
export function PriceMap({
  communities,
  first,
  className,
}: {
  communities: PricedCommunity[];
  /** Described until another one is picked. */
  first: PricedCommunity;
  className?: string;
}) {
  const router = useRouter();
  const view = useRef<SVGGElement>(null);
  /** Not from the click itself: older versions of Safari do not say there what made it. */
  const byFinger = useRef(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = communities.find(({ id }) => id === pickedId);
  const shown = picked ?? first;

  function communityAt(event: React.PointerEvent | React.MouseEvent, reach: number): PricedCommunity | undefined {
    const matrix = view.current?.getScreenCTM();
    if (!matrix) return undefined;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const pixels = Math.hypot(matrix.a, matrix.b);
    const away = ({ at }: PricedCommunity) => Math.hypot(at[0] - point.x, at[1] - point.y) * pixels;
    const nearest = (list: PricedCommunity[], within: number) =>
      list.reduce<PricedCommunity | undefined>(
        (best, one) => (away(one) <= within && (!best || away(one) < away(best)) ? one : best),
        undefined,
      );
    const under = event.target instanceof Element ? event.target.closest<SVGElement>("[data-community]") : null;
    return (
      nearest(
        communities.filter(({ small }) => small),
        ON_IT,
      ) ??
      communities.find(({ id }) => id === under?.dataset.community) ??
      nearest(communities, reach)
    );
  }

  return (
    <div className={cn("price-map relative", className)} style={viewStyle}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="price-map-city"
        data-over={picked ? "" : undefined}
        onPointerDown={(event) => {
          byFinger.current = event.pointerType === "touch";
        }}
        onPointerMove={(event) => {
          if (event.pointerType !== "touch") setPickedId(communityAt(event, REACH.mouse)?.id ?? null);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") setPickedId(null);
        }}
        onClick={(event) => {
          const community = communityAt(event, byFinger.current ? REACH.finger : REACH.mouse);
          if (community && (!byFinger.current || community.id === pickedId)) {
            router.push(buildingSearchHref({ area: community.id }));
          } else {
            setPickedId(community?.id ?? null);
          }
        }}
      >
        <g ref={view} className="price-map-view">
          <use href={`${dubai.src}#communities`} className="price-map-lines" />
          {communities.map((community) =>
            community.outline ? (
              <path
                key={community.id}
                d={community.outline}
                data-community={community.id}
                data-few={community.few || undefined}
                className="price-map-area price-map-tint price-color"
                style={tintStyle(community)}
              />
            ) : null,
          )}
          {shown.outline ? <path d={shown.outline} className="price-map-picked" /> : null}
          <use href={`${dubai.src}#sea`} className="price-map-sea" />
          {communities.map((community) => {
            if (community.outline) return null;
            const point = `M${community.at.join(" ")}h0`;
            return (
              <g
                key={community.id}
                data-community={community.id}
                className="price-map-tint price-color"
                style={tintStyle(community)}
              >
                <path d={point} className={community === shown ? "price-map-picked-dot" : "price-map-dot-edge"} />
                <path d={point} data-few={community.few || undefined} className="price-map-dot" />
              </g>
            );
          })}
        </g>
      </svg>

      <div aria-hidden="true">
        {communities.map((community) =>
          mapNames[community.id] ? <Name key={community.id} community={community} {...mapNames[community.id]} /> : null,
        )}
        {picked ? (
          <p className="price-map-tip" style={placeStyle(picked.tall, picked.wide)}>
            <span className="font-semibold">{picked.name}</span> {formatPerSqft(picked.price)}
          </p>
        ) : null}
      </div>

      <Link
        href={buildingSearchHref({ area: shown.id })}
        className="absolute inset-x-5 bottom-0 grid gap-1 rounded-2xl border border-border bg-card py-3.5 ps-6 pe-4 pressable md:start-0 md:end-auto md:w-96"
      >
        <span
          aria-hidden="true"
          className="price-color absolute inset-y-3.5 start-2.5 w-1 rounded-full bg-(--color)"
          style={tintStyle(shown)}
        />
        <span className="flex items-baseline justify-between gap-3">
          <span className="leading-tight font-semibold text-foreground">{shown.name}</span>
          <span className="shrink-0 font-display text-xl leading-tight text-foreground">
            {formatPerSqft(shown.price)}
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{messages.catalogue.salesCount(shown.sales)}</span>
          <span className="shrink-0 font-semibold text-primary">{copy.see}</span>
        </span>
      </Link>
    </div>
  );
}

/** A name on the map, beside its community. */
function Name({ community, tall, wide }: { community: PricedCommunity } & (typeof mapNames)[string]) {
  return (
    <span
      className="price-map-name"
      style={
        {
          ...placeStyle(
            [community.tall[0] + tall[0], community.tall[1] + tall[1]],
            [community.wide[0] + wide[0], community.wide[1] + wide[1]],
          ),
          "--tall-end": tall[2],
          "--wide-end": wide[2],
        } as React.CSSProperties
      }
    >
      {community.name}
    </span>
  );
}
