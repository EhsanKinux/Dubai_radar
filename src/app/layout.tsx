import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Manrope } from "next/font/google";
import { Suspense } from "react";

import { siteConfig } from "@/config/site";
import { OfflineBanner } from "@/features/pwa/components/offline-banner";
import { UpdatePrompt } from "@/features/pwa/components/update-prompt";
import { SplashController } from "@/features/splash/components/splash-controller";
import { SplashScreen } from "@/features/splash/components/splash-screen";
import { defaultLocale, localeDirection } from "@/i18n";
import { bootScript } from "@/lib/boot-script";
import { AppProviders } from "@/providers/app-providers";

import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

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
    statusBarStyle: "black-translucent",
  },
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
      className={`${manrope.variable} ${instrumentSerif.variable}`}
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
          <OfflineBanner />
          <UpdatePrompt />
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
