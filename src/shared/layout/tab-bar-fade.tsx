/**
 * Lets a page with pictures fade into its own colour under the tab bar. The bar
 * is clear glass (ADR-016), and its words must stay readable whatever scrolls by
 * below it. Pages of text need none.
 */
export function TabBarFade() {
  return <div aria-hidden="true" className="tabbar-fade pointer-events-none fixed inset-x-0 bottom-0 z-30 lg:hidden" />;
}
