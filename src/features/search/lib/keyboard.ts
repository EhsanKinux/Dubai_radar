/** Puts a phone's keyboard away, which would lie over the results. With a mouse the field keeps the focus. */
export function closeKeyboard(): void {
  const field = document.activeElement;
  if (field instanceof HTMLInputElement && window.matchMedia("(pointer: coarse)").matches) field.blur();
}
