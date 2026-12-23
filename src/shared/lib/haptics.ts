/**
 * A short tap in the hand when something was done, as a native control gives.
 * Android only: iPhones offer websites nothing like it.
 */
export function tick(): void {
  // Until someone has touched the page, browsers refuse it with a warning.
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(10);
}
