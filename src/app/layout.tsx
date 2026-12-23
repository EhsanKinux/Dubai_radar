import type { Metadata, Viewport } from "next";
import { Suspense } from "react";

import { InstallHost } from "@/features/pwa/components/install-host";
import { InstalledApp } from "@/features/pwa/components/installed-app";
import { OfflineBanner } from "@/features/pwa/components/offline-banner";
import { PullToRefresh } from "@/features/pwa/components/pull-to-refresh";
import { UpdatePrompt } from "@/features/pwa/components/update-prompt";
import { SavedSync } from "@/features/saved/components/saved-sync";
import { SplashController } from "@/features/splash/components/splash-controller";
import { SplashScreen } from "@/features/splash/components/splash-screen";
import { siteConfig } from "@/shared/config/site";
import { defaultLocale, localeDirection } from "@/shared/i18n";
import { NoticeHost } from "@/shared/layout/notice-host";
import { PageMotion } from "@/shared/layout/page-motion";
import { bootScript } from "@/shared/lib/boot-script";

import { fontVariables } from "./fonts";
import { AppProviders } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} · Homes in Dubai, on a 3D map`,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  appleWebApp: {
    capable: true,
    title: siteConfig.shortName,
    // The bar keeps a strip of its own, in the page's colour (`followThemeColor`).
    // "black-translucent" lays it over the page with a white clock, which nobody
    // can read in the light theme or on the map (ADR-031).
    statusBarStyle: "default",
  },
  // Next.js writes only the standard name; iOS shows launch pictures with this one.
  other: { "apple-mobile-web-app-capable": "yes" },
  // Stops iOS turning prices and unit numbers into phone links.
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Draw under the notch and home indicator; `*-safe` utilities pad back in.
  viewportFit: "cover",
  themeColor: siteConfig.colors.night,
  colorScheme: "dark light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang={defaultLocale}
      dir={localeDirection[defaultLocale]}
      data-theme="dark"
      // Glassy UI's theme follows ours (ADR-015); GlassBridge keeps them in step.
      data-lg-theme="dark"
      data-lg-mode="clear"
      className={fontVariables}
      // Keeps the whole page in React's transitions (`PageMotion`).
      style={{ viewTransitionName: "root" }}
      // The boot script sets data-* attributes on <html> before hydration.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <noscript>
          <style>{".splash{display:none}"}</style>
        </noscript>
      </head>
      <body className="antialiased">
        <AppProviders>
          {children}
          <Suspense fallback={null}>
            <PageMotion />
          </Suspense>
          <OfflineBanner />
          <UpdatePrompt />
          <NoticeHost />
          <InstalledApp />
          {/* These read the pathname, so they must not block the static shell. */}
          <Suspense fallback={null}>
            <SavedSync />
            <PullToRefresh />
            <InstallHost />
          </Suspense>
        </AppProviders>
        <SplashScreen />
        {/* Reads the pathname, so it must not block the static shell. */}
        <Suspense fallback={null}>
          <SplashController />
        </Suspense>
      </body>
    </html>
  );
}
