import { cn } from "@/shared/lib/utils";

/** One picture in both file types: AVIF is about half the size, WebP is for browsers without it. */
export interface PictureFiles {
  avif: string;
  webp: string;
}

/**
 * A decorative picture from our own files. Plain `<picture>`: the files are
 * already as small as they get, so there is nothing for `next/image` to do.
 */
export function Picture({
  files,
  className,
  ...props
}: { files: PictureFiles } & Omit<React.ComponentProps<"img">, "src">) {
  return (
    <picture>
      <source type="image/avif" srcSet={files.avif} />
      <img
        src={files.webp}
        alt=""
        draggable={false}
        decoding="async"
        className={cn("select-none", className)}
        {...props}
      />
    </picture>
  );
}
