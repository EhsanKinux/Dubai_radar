import type { SourceCredit } from "@/shared/api/generated/model";
import { messages } from "@/shared/i18n";

import { formatDay } from "../lib/format";

const copy = messages.catalogue;

/**
 * Credits for the open data on a screen, as the licences ask (OpenStreetMap's
 * ODbL needs "© OpenStreetMap contributors"), with when each source last
 * brought data. Sources that have never brought data are left out.
 */
export function SourcesNote({ sources }: { sources: SourceCredit[] }) {
  const shown = sources.filter((source) => source.updatedOn);
  if (shown.length === 0) return null;

  return (
    <section aria-labelledby="sources-title" className="grid gap-2 text-sm text-muted-foreground">
      <h2 id="sources-title" className="font-semibold text-foreground">
        {copy.sourcesTitle}
      </h2>
      <p className="text-pretty">{copy.sourcesBody}</p>
      <ul className="grid gap-1">
        {shown.map((source) => (
          <li key={source.code}>
            {source.attribution}
            {source.updatedOn ? ` · ${copy.updated(formatDay(source.updatedOn))}` : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}
