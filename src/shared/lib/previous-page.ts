/** The part of the Navigation API used here; not in TypeScript's DOM types yet. */
interface NavigationLike {
  currentEntry?: { index: number } | null;
  entries(): { url: string | null }[];
}

/** The browser lists pages of the same site only, so an entry before this one is ours. */
function previousEntry() {
  const navigation = (window as { navigation?: NavigationLike }).navigation;
  const index = navigation?.currentEntry?.index ?? 0;
  return index > 0 ? navigation?.entries()[index - 1] : undefined;
}

/** Whether going back stays in the app. False too in browsers without the Navigation API. */
export const hasPreviousPage = () => previousEntry() !== undefined;

/** The path that going back leads to, where the browser tells. */
export function previousPage(): string | undefined {
  const url = previousEntry()?.url;
  return url ? new URL(url).pathname : undefined;
}
