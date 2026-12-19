import { Suspense } from "react";

import { TabBar, TabBarFallback } from "@/components/layout/tab-bar";

/**
 * The app shell: every top-level screen shares the tab bar. Screens opened
 * from a tab (a home, the plans) live outside this group and cover the bar,
 * the way a pushed screen does in a native app.
 */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:ps-24">
      {children}
      {/* `usePathname` can't resolve while prerendering a route with unknown params. */}
      <Suspense fallback={<TabBarFallback />}>
        <TabBar />
      </Suspense>
    </div>
  );
}
