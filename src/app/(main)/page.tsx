import { Logo } from "@/components/brand/logo";
import { Screen } from "@/components/layout/screen";
import { PlusBanner } from "@/features/billing/components/plus-banner";
import { HomeHero, PurposeSections } from "@/features/listings/components/home-hero";
import {
  AreasSection,
  FeaturedSection,
  ProjectsSection,
} from "@/features/listings/components/home-sections";
import { RecentlyViewed } from "@/features/listings/components/recently-viewed";
import { InstallCard } from "@/features/pwa/components/install-card";
import { messages } from "@/i18n";

/**
 * Home. Fully static: listings come from the catalogue, and the parts that
 * depend on the visitor (buy or rent, recently viewed) are decided on the
 * client, so the page is served as one prerendered shell.
 */
export default function HomePage() {
  return (
    <Screen>
      <header className="flex h-11 shrink-0 items-center lg:hidden">
        <Logo />
      </header>

      <main className="grid gap-10 pt-5 lg:pt-0">
        <HomeHero />

        <PurposeSections
          buy={<FeaturedSection purpose="buy" />}
          rent={<FeaturedSection purpose="rent" />}
        />
        <AreasSection />
        <RecentlyViewed />
        <ProjectsSection />
        <PlusBanner />
        <InstallCard />

        <p className="text-sm text-pretty text-muted-foreground">{messages.home.sampleNote}</p>
      </main>
    </Screen>
  );
}
