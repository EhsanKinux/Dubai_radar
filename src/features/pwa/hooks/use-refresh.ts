"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { syncSaved } from "@/entities/saved/lib/commands";

/** Quicker than this, nobody sees that something happened. */
const LEAST_MS = 600;

/**
 * Asks the server again for what is on screen: the page itself, what its lists
 * and maps have loaded, and the saved list. The page keeps its place and what
 * was typed into it.
 */
export function useRefresh(): { refreshing: boolean; refresh: () => void } {
  const router = useRouter();
  const queries = useQueryClient();
  const [refreshing, startTransition] = useTransition();

  const refresh = () =>
    startTransition(async () => {
      router.refresh();
      await Promise.all([
        queries.invalidateQueries(),
        syncSaved(),
        new Promise((resolve) => window.setTimeout(resolve, LEAST_MS)),
      ]);
    });

  return { refreshing, refresh };
}
