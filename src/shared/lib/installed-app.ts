/** Whether this is the installed app and not a browser tab. In CSS: the `standalone:` variant. */
export function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iPhones and iPads had this before the media query.
    ("standalone" in navigator && navigator.standalone === true)
  );
}
