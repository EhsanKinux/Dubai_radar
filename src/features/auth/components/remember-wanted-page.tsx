"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { rememberReturnTo } from "@/entities/session/lib/return-to";
import { authQuery } from "@/shared/config/routes";

/**
 * Keeps the page someone wanted until they have signed in. It runs only for an
 * auth page that is really on the screen, unlike the requests the server gets
 * for links it is asked about in advance (ADR-030). Renders nothing. Reads the
 * URL: render inside <Suspense fallback={null}>.
 */
export function RememberWantedPage() {
  const wanted = useSearchParams().get(authQuery.next);

  useEffect(() => {
    if (wanted) rememberReturnTo(wanted);
  }, [wanted]);

  return null;
}
