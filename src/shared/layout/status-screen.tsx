import type { LucideIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";

interface StatusScreenProps {
  icon: LucideIcon;
  title: string;
  body: string;
  /** What can be done about it: buttons, one under the other. */
  children: React.ReactNode;
  /** Leaves room for the tab bar. */
  underTabBar?: boolean;
  /** Read out at once by screen readers, for a screen that appears by itself. */
  alert?: boolean;
}

/**
 * A whole screen that says one thing: the page does not exist, is not on this
 * device, or cannot be loaded now.
 */
export function StatusScreen({ icon: Icon, title, body, children, underTabBar, alert }: StatusScreenProps) {
  return (
    <main
      className={cn(
        "mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-safe pt-safe text-center",
        underTabBar ? "pb-tabbar lg:pb-safe" : "pb-safe",
      )}
    >
      <div className="grid size-16 place-items-center rounded-full border border-border bg-card">
        <Icon aria-hidden="true" className="size-7 text-muted-foreground" />
      </div>
      <div role={alert ? "alert" : undefined}>
        <h1 className="mt-6 font-display text-4xl text-balance text-foreground">{title}</h1>
        <p className="mt-3 text-pretty text-muted-foreground">{body}</p>
      </div>
      <div className="mt-8 grid w-full gap-3">{children}</div>
    </main>
  );
}
