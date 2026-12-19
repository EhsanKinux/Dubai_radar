"use client";

import { Heart } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { messages } from "@/i18n";

import { useSavedProperties } from "../hooks/use-device-library";
import { PropertyCard } from "./property-card";

const copy = messages.saved;

/** The homes saved on this device, or a way to go and find some. */
export function SavedList() {
  const { data: saved, isPending } = useSavedProperties();

  if (isPending) return <SavedListSkeleton />;

  if (!saved || saved.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <div className="grid size-16 place-items-center rounded-full bg-raised text-primary">
          <Heart aria-hidden="true" className="size-7" />
        </div>
        <h2 className="mt-5 font-display text-[1.75rem] leading-tight text-foreground">
          {copy.emptyTitle}
        </h2>
        <p className="mt-2 max-w-xs text-pretty text-muted-foreground">{copy.emptyBody}</p>
        <Button asChild className="mt-6">
          <Link href={routes.search}>{copy.browse}</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">{copy.deviceNote}</p>
      <ul className="mt-5 grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
        {saved.map((property) => (
          <li key={property.id}>
            <PropertyCard
              property={property}
              sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw"
            />
          </li>
        ))}
      </ul>
    </>
  );
}

function SavedListSkeleton() {
  return (
    <div aria-hidden="true" className="mt-9 grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1].map((key) => (
        <div key={key}>
          <div className="aspect-[4/3] animate-pulse rounded-2xl bg-card" />
          <div className="mt-3 h-6 w-40 animate-pulse rounded-md bg-card" />
        </div>
      ))}
    </div>
  );
}
