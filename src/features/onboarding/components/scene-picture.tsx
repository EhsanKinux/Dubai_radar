import type { ScenePictures } from "../data/pictures";

const className = "absolute inset-0 size-full select-none";

/**
 * A picture of the flight, in the shape of the screen. Plain `<picture>`: the
 * files are already as small as they get, and `next/image` cannot choose by
 * orientation. Decorative, so it has no text of its own.
 */
export function ScenePicture({
  files,
  first = false,
  onLoad,
  ref,
}: {
  files: ScenePictures;
  /** The one on screen when the page opens. */
  first?: boolean;
  onLoad?: () => void;
  ref?: React.Ref<HTMLImageElement>;
}) {
  return (
    <picture>
      <source media="(orientation: landscape)" type="image/avif" srcSet={files.wide.avif} />
      <source media="(orientation: landscape)" srcSet={files.wide.webp} />
      <source type="image/avif" srcSet={files.tall.avif} />
      <img
        ref={ref}
        src={files.tall.webp}
        alt=""
        draggable={false}
        decoding={first ? "sync" : "async"}
        fetchPriority={first ? "high" : "low"}
        onLoad={onLoad}
        className={className}
      />
    </picture>
  );
}
