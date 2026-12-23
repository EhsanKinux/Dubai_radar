import { cn } from "@/shared/lib/utils";

/**
 * Frame for a tab screen: safe-area padding, room for the tab bar, and a
 * width cap on large displays.
 */
export function Screen({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-safe pt-safe pb-tabbar lg:px-10 lg:pt-10 lg:pb-12",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** The large title at the top of a tab screen, with an optional trailing control. */
export function ScreenHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="flex min-h-11 items-end justify-between gap-4 pt-2">
      <h1 className="font-display text-[2.5rem] leading-[1.05] text-foreground">{title}</h1>
      {children}
    </header>
  );
}

/** Heading for a section inside a screen, with an optional link on the end side. */
export function SectionHeader({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h2 id={id} className="font-display text-[1.75rem] leading-tight text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm text-pretty text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </div>
  );
}
