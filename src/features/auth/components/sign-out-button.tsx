"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { clearPrivateData } from "@/features/pwa/lib/clear-private-caches";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { signOutAction } from "../actions";

export function SignOutButton({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      // Nothing of this person's stays on a shared device: stored homes and
      // cached pages first, then whatever is still held in memory.
      await clearPrivateData();
      queryClient.clear();
      await signOutAction();
    });
  }

  return (
    <Button
      type="button"
      variant="secondary"
      className={cn("w-full text-destructive", className)}
      disabled={isPending}
      onClick={signOut}
    >
      <LogOut className="rtl:rotate-180" />
      {messages.auth.signOut}
    </Button>
  );
}
