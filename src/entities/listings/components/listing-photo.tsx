"use client";

import Image, { type ImageLoader } from "next/image";

import { cn } from "@/shared/lib/utils";

import { photoUrl } from "../lib/photo-url";
import type { Photo } from "../types";

const loader: ImageLoader = ({ src, width, quality }) => photoUrl(src, width, quality);

/**
 * A listing photo that fills its parent, which must be positioned and have a
 * fixed aspect ratio. A Client Component only because `next/image` loaders
 * are functions and cannot be passed from the server.
 */
export function ListingPhoto({
  photo,
  sizes,
  preload = false,
  className,
}: {
  photo: Photo;
  /** How wide the photo is drawn, as a `sizes` attribute. */
  sizes: string;
  /** Set for photos above the fold so they are not lazy-loaded. */
  preload?: boolean;
  className?: string;
}) {
  return (
    <Image
      loader={loader}
      src={photo.src}
      alt={photo.alt}
      fill
      sizes={sizes}
      preload={preload}
      className={cn("object-cover", className)}
    />
  );
}
