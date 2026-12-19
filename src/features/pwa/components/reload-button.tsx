"use client";

import { RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { messages } from "@/i18n";

/** Retries the page the visitor was trying to reach. */
export function ReloadButton() {
  return (
    <Button type="button" onClick={() => window.location.reload()}>
      <RotateCw />
      {messages.common.retry}
    </Button>
  );
}
