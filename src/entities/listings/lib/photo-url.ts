/**
 * URL of a listing photo at a given width. Sample photos live on Unsplash's
 * image CDN, which resizes and re-encodes on request, so the browser fetches
 * the right size directly and the Next.js image optimiser is not involved.
 * When the backend serves its own media, this is the function to change.
 */
export function photoUrl(src: string, width: number, quality = 70): string {
  return `${src}?auto=format&w=${width}&q=${quality}`;
}
