"use client";

import { Laptop, Smartphone } from "lucide-react";
import { useState, useTransition } from "react";

import type { DeviceSession } from "@/shared/api/generated/model";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/form-error";

import { revokeSessionAction } from "../actions";
import { deviceLabel } from "../lib/device-label";
import { relativeTime } from "../lib/relative-time";

const copy = messages.profile.devices;

const isPhone = (userAgent?: string | null) => !!userAgent && /iPhone|Android|Mobile/.test(userAgent);

/** Where the person is signed in; every device but this one can be signed out. */
export function DeviceList({ sessions }: { sessions: DeviceSession[] }) {
  const [pendingId, setPendingId] = useState<string>();
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();

  function signOut(id: string) {
    setError(undefined);
    setPendingId(id);
    startTransition(async () => {
      try {
        const failure = await revokeSessionAction(id);
        if (failure) setError(failure.message);
      } catch {
        setError(messages.auth.errors.unknown);
      } finally {
        setPendingId(undefined);
      }
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <FormError message={error} />
      <ul className="divide-y divide-border">
        {sessions.map((session) => {
          const label = deviceLabel(session.userAgent);
          const Icon = isPhone(session.userAgent) ? Smartphone : Laptop;
          return (
            <li key={session.id} className="flex min-h-20 items-center gap-4 py-3">
              <Icon aria-hidden="true" className="size-6 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-foreground">{label}</p>
                <p className="text-sm text-muted-foreground">
                  {session.current ? (
                    <span className="font-semibold text-primary">{copy.thisDevice}</span>
                  ) : (
                    copy.lastActive(relativeTime(session.lastSeenAt))
                  )}
                  {" · "}
                  {copy.signedIn(relativeTime(session.createdAt))}
                </p>
              </div>
              {session.current ? null : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="text-destructive"
                  aria-label={copy.signOutDeviceLabel(label)}
                  disabled={pendingId === session.id}
                  onClick={() => signOut(session.id)}
                >
                  {pendingId === session.id ? copy.signingOut : copy.signOutDevice}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
