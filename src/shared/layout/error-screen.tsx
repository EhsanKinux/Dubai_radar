"use client";

import { CloudAlert, RotateCw } from "lucide-react";
import { useTransition } from "react";

import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";

import { StatusScreen } from "./status-screen";

/** What Next.js hands to an `error.tsx`. */
export interface ErrorPageProps {
  error: unknown;
  /** Asks the server for the page again and draws it. */
  retry: () => void;
}

/** The number under which the server logged the error, if it happened there. */
function referenceOf(error: unknown): string | null {
  return error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;
}

/** A page that cannot be loaded, nearly always because the backend is away. */
export function ErrorScreen({
  error,
  retry,
  underTabBar,
  children,
}: ErrorPageProps & { underTabBar?: boolean; children?: React.ReactNode }) {
  const [retrying, startTransition] = useTransition();
  const reference = referenceOf(error);

  return (
    <StatusScreen
      icon={CloudAlert}
      title={messages.failure.title}
      body={messages.failure.body}
      underTabBar={underTabBar}
      alert
    >
      <Button type="button" disabled={retrying} onClick={() => startTransition(() => retry())}>
        <RotateCw />
        {retrying ? messages.failure.retrying : messages.common.retry}
      </Button>
      {children}
      {reference ? (
        <p className="text-xs text-muted-foreground">{messages.failure.reference(reference)}</p>
      ) : null}
    </StatusScreen>
  );
}
