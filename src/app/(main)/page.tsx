import { Suspense } from "react";

import { PlusBanner } from "@/features/billing/components/plus-banner";
import { HomeHero } from "@/features/home/components/home-hero";
import {
  AreasSection,
  BuildingsSection,
  ExploreSection,
  RecentSalesSection,
  SectionSkeleton,
  SourcesSection,
} from "@/features/home/components/home-sections";
import { RecentBuildings } from "@/features/home/components/recent-buildings";
import { Screen } from "@/shared/layout/screen";
import { TabBarFade } from "@/shared/layout/tab-bar-fade";

/**
 * Home: market data and buildings first (BE-023). The frame is static; each
 * catalogue section streams in behind its own placeholder.
 */
export default function HomePage() {
  return (
    <Screen>
      <main className="grid grid-cols-1 gap-10">
        <HomeHero />
        <RecentBuildings />

        <Suspense fallback={<SectionSkeleton className="h-[21rem] lg:h-[24rem]" />}>
          <ExploreSection />
        </Suspense>
        <Suspense fallback={<SectionSkeleton className="h-[30rem] md:h-[36rem]" />}>
          <AreasSection />
        </Suspense>
        <Suspense fallback={<SectionSkeleton className="h-72" />}>
          <BuildingsSection />
        </Suspense>
        <Suspense fallback={<SectionSkeleton className="h-96" />}>
          <RecentSalesSection />
        </Suspense>
        <PlusBanner />

        <Suspense fallback={null}>
          <SourcesSection />
        </Suspense>
      </main>
      <TabBarFade />
    </Screen>
  );
}
