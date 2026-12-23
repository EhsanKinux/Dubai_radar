"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { authQuery } from "@/shared/config/routes";

/**
 * The token from an emailed link (`?token=`). Once read, it is removed from
 * the address bar so it does not linger in history or on a shared screen.
 * Uses the URL: render inside <Suspense>.
 */
export function useLinkToken(): string | null {
  const params = useSearchParams();
  const [token] = useState(() => params.get(authQuery.token));

  useEffect(() => {
    if (!token) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(authQuery.token);
    // `null` state, as Next documents: its router then syncs to the new URL.
    window.history.replaceState(null, "", url);
  }, [token]);

  return token;
}
