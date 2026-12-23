"use client";

import Link from "next/link";

import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { ErrorScreen, type ErrorPageProps } from "@/shared/layout/error-screen";
import { Button } from "@/shared/ui/button";

/** Any page outside the tabs that cannot be loaded. */
export default function PageError(props: ErrorPageProps) {
  return (
    <ErrorScreen {...props}>
      <Button asChild variant="ghost">
        <Link href={routes.home}>{messages.common.goHome}</Link>
      </Button>
    </ErrorScreen>
  );
}
