"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";

import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";

/** Retries the page the visitor was trying to reach, by itself once the connection is back. */
export function ReloadButton() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  return (
    <Button type="button" onClick={() => window.location.reload()}>
      <RotateCw />
      {messages.common.retry}
    </Button>
  );
}
