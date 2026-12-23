"use client";

import {
  Check,
  Ellipsis,
  EllipsisVertical,
  ExternalLink,
  MonitorDown,
  PanelBottom,
  Share,
  SquarePlus,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { LogoMark } from "@/shared/brand/logo-mark";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { DialogSheet } from "@/shared/ui/dialog-sheet";

import type { InstallSteps, InstallWay } from "../lib/install-way";
import { promptInstall } from "../store/install-store";

const copy = messages.pwa.install;

/** What to look for on the screen at each step. */
const stepIcons: Record<InstallSteps, LucideIcon[]> = {
  iphone: [Share, SquarePlus, Check],
  ipad: [Share, SquarePlus, Check],
  iosChrome: [Share, SquarePlus, Check],
  iosOther: [Share, SquarePlus, Check],
  mac: [PanelBottom, Check],
  android: [EllipsisVertical, SquarePlus, Check],
  desktop: [MonitorDown, Check],
  inApp: [Ellipsis, ExternalLink, UserRound],
};

/** On Apple's systems the installed app keeps its own sign-in, apart from the browser's. */
const signsInAgain: readonly InstallWay[] = ["iphone", "ipad", "iosChrome", "iosOther", "mac"];

function bodyFor(way: InstallWay): string {
  if (way === "installed") return copy.installed;
  if (way === "unavailable") return copy.unavailable;
  return way === "inApp" ? copy.inApp : copy.body;
}

/**
 * How to install the app: a button where the browser has a dialog of its own,
 * else the steps in this browser. Loaded when it is first needed.
 */
export function InstallSheet({
  open,
  way,
  suggested,
  onClose,
}: {
  open: boolean;
  way: InstallWay;
  /** It came by itself, so it can be sent away by name. */
  suggested: boolean;
  onClose: () => void;
}) {
  const steps = way in stepIcons ? (way as InstallSteps) : null;

  function install() {
    // First the browser's dialog, straight from this tap; it lies over the closing sheet.
    void promptInstall();
    onClose();
  }

  return (
    <DialogSheet
      open={open}
      onClose={onClose}
      title={copy.title}
      quiet={suggested}
      footer={
        way === "prompt" || suggested ? (
          <div className="grid gap-2">
            {way === "prompt" ? (
              <Button type="button" onClick={install}>
                {copy.action}
              </Button>
            ) : null}
            {suggested ? (
              <Button type="button" variant={way === "prompt" ? "ghost" : "secondary"} onClick={onClose}>
                {copy.notNow}
              </Button>
            ) : null}
          </div>
        ) : undefined
      }
    >
      <div className="flex items-center gap-4">
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-brand-night ring-1 ring-brand-sand/25">
          <LogoMark className="size-11" />
        </div>
        <p className="text-pretty text-foreground">{bodyFor(way)}</p>
      </div>

      {steps ? (
        <ol className="mt-6 grid gap-4">
          {copy.steps[steps].map((text, index) => {
            const Icon = stepIcons[steps][index];
            return (
              <li key={text} className="flex items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-sm font-semibold text-foreground">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 text-pretty text-foreground">{text}</span>
                <Icon aria-hidden="true" className="size-6 shrink-0 text-primary" />
              </li>
            );
          })}
        </ol>
      ) : null}
      {signsInAgain.includes(way) ? (
        <p className="mt-5 text-sm text-pretty text-muted-foreground">{copy.signInAgain}</p>
      ) : null}
    </DialogSheet>
  );
}
