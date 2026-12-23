import Link from "next/link";

import { cn } from "@/shared/lib/utils";
import { Picture, type PictureFiles } from "@/shared/ui/picture";

/** A picture that opens the real thing in 3D. The text lies on the picture's darker end. */
export function ExploreCard({
  href,
  name,
  place,
  picture,
  className,
}: {
  href: string;
  name: string;
  place: string;
  picture: PictureFiles;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative isolate flex h-[21rem] flex-col justify-end overflow-hidden rounded-3xl bg-brand-night-raised p-4 text-brand-ivory pressable lg:h-[24rem] lg:p-5",
        className,
      )}
    >
      <Picture
        files={picture}
        loading="lazy"
        // Not loaded for a first visitor, who is on the way to the introduction.
        className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-700 ease-out-quart group-hover:scale-105 in-data-gate:hidden"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 h-2/5 bg-linear-to-t from-brand-night/85 to-transparent"
      />
      <span className="font-display text-2xl leading-tight">{name}</span>
      <span className="text-sm text-brand-ivory/85">{place}</span>
    </Link>
  );
}
