"use client";

import { CloudOff, Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useId } from "react";

import { useSaved } from "@/entities/saved/hooks/use-saved";
import { savedKey } from "@/entities/saved/lib/items";
import { syncSaved } from "@/entities/saved/lib/sync";
import type { SavedEntry } from "@/entities/saved/types";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";

import { SavedCard } from "./saved-card";

const copy = messages.saved;

/** The person's saved buildings and homes, from this device, kept in step with the account. */
export function SavedList() {
  const { device, entries, unsent, sync } = useSaved();

  // Fresh prices, and what other devices saved.
  useEffect(() => {
    void syncSaved();
  }, []);

  // An empty device says nothing until the account has answered once.
  if (device === "loading" || (device === "ready" && entries.length === 0 && sync === null)) {
    return <SavedListSkeleton />;
  }

  const waiting = sync === "failed" ? copy.waiting(unsent) : null;
  if (entries.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <div className="grid size-16 place-items-center rounded-full bg-raised text-primary">
          <Heart aria-hidden="true" className="size-7" />
        </div>
        <h2 className="mt-5 font-display text-[1.75rem] leading-tight text-foreground">
          {device === "unavailable" ? copy.unavailableTitle : copy.emptyTitle}
        </h2>
        <p className="mt-2 max-w-xs text-pretty text-muted-foreground">
          {device === "unavailable" ? copy.unavailableBody : (waiting ?? copy.emptyBody)}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href={routes.search}>{copy.browse}</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={routes.map}>{copy.openMap}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const buildings = entries.filter(({ item }) => item.kind === "building");
  const homes = entries.filter(({ item }) => item.kind === "home");
  return (
    <>
      <p role="status" className="flex items-center gap-2 text-sm text-pretty text-muted-foreground">
        {waiting ? <CloudOff aria-hidden="true" className="size-4 shrink-0" /> : null}
        {waiting ?? copy.syncedNote}
      </p>
      <div className="mt-5 grid grid-cols-1 gap-8">
        <Group title={copy.buildings(buildings.length)} entries={buildings} />
        <Group title={copy.homes(homes.length)} entries={homes} />
      </div>
    </>
  );
}

function Group({ title, entries }: { title: string; entries: SavedEntry[] }) {
  const titleId = useId();
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby={titleId} className="grid grid-cols-1 gap-3">
      <h2 id={titleId} className="text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <li key={savedKey(entry.item)} className="min-w-0">
            <SavedCard entry={entry} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SavedListSkeleton() {
  return (
    <div aria-hidden="true" className="mt-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1].map((key) => (
        <div key={key} className="h-44 animate-pulse rounded-2xl bg-card" />
      ))}
    </div>
  );
}
