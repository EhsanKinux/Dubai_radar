"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { useState, useTransition } from "react";

import { sendBeforeSignOut } from "@/entities/saved/lib/commands";
import { clearPrivateData } from "@/entities/session/lib/clear-private-data";
import { noticeQuery, notices, routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DialogSheet } from "@/shared/ui/dialog-sheet";

import { signOutAction, signOutEverywhereAction } from "../actions";

type SignOutButtonProps = {
  className?: string;
  /** End every session of the account, on every device. */
  everywhere?: boolean;
};

const copy = messages.auth;

/**
 * Asks first, then signs out, wipes this person's data from the device and
 * loads Home with "You're signed out". A full page load, not a client
 * navigation, so no screen held in memory can show the account afterwards.
 * Saved changes the account has not seen are sent first; if they cannot be,
 * the person is told once before they are lost.
 */
export function SignOutButton({ className, everywhere = false }: SignOutButtonProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [unsent, setUnsent] = useState(0);
  const [isPending, startTransition] = useTransition();
  const confirm = everywhere ? copy.signOutEverywhereConfirm : copy.signOutConfirm;
  const label = everywhere ? copy.signOutEverywhere : copy.signOut;
  const Icon = everywhere ? MonitorSmartphone : LogOut;

  function close() {
    setOpen(false);
    setUnsent(0);
  }

  function signOut() {
    startTransition(async () => {
      if (unsent === 0) {
        const waiting = await sendBeforeSignOut();
        if (waiting > 0) {
          setUnsent(waiting);
          return;
        }
      }
      try {
        await (everywhere ? signOutEverywhereAction() : signOutAction());
      } finally {
        // Even if the backend could not be reached, the cookie is gone.
        await clearPrivateData();
        queryClient.clear();
        window.location.replace(`${routes.home}?${noticeQuery}=${notices.signedOut}`);
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className={cn("w-full text-destructive", className)}
        onClick={() => setOpen(true)}
      >
        <Icon className={everywhere ? undefined : "rtl:rotate-180"} />
        {label}
      </Button>
      <DialogSheet
        open={open}
        onClose={() => {
          if (!isPending) close();
        }}
        title={confirm.title}
      >
        <div className="grid gap-4">
          <p className="text-pretty text-foreground">{confirm.body}</p>
          {unsent > 0 ? (
            <p role="alert" className="text-sm text-pretty text-destructive">
              {copy.signOutUnsent(unsent)}
            </p>
          ) : null}
          <Button type="button" className="text-destructive" variant="secondary" disabled={isPending} onClick={signOut}>
            <Icon className={everywhere ? undefined : "rtl:rotate-180"} />
            {isPending ? copy.signingOut : confirm.confirm}
          </Button>
          <Button type="button" variant="ghost" disabled={isPending} onClick={close}>
            {copy.signOutConfirm.cancel}
          </Button>
        </div>
      </DialogSheet>
    </>
  );
}
