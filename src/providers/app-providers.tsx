"use client";

import { SerwistProvider } from "@serwist/turbopack/react";
import { isServer, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";

import { GlassProvider } from "@/components/glassyui/glass-provider";
import { InstallPromptListener } from "@/features/pwa/components/install-prompt-listener";
import { serviceWorkerUrl } from "@/features/pwa/lib/constants";
import { getActiveTheme, subscribeToTheme, syncThemeColor, type Theme } from "@/lib/theme";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Above zero so data prefetched on the server isn't refetched on mount.
        staleTime: 60 * 1000,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

function getQueryClient() {
  // Server: always a new client, so requests never share a cache.
  if (isServer) return makeQueryClient();
  // Browser: one client for the session. Not `useState`, because React throws
  // state away if this component suspends during its initial render.
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  // The boot script may have switched to the light theme before paint.
  useEffect(() => syncThemeColor(), []);

  return (
    <SerwistProvider
      swUrl={serviceWorkerUrl}
      // No service worker in development: it would serve stale builds.
      disable={process.env.NODE_ENV === "development"}
      // Both default to true. The first patches `history` to precache every
      // visited URL; the second reloads the page on reconnect, which would
      // throw away form input. Offline scope is explicit instead (ADR-002).
      cacheOnNavigation={false}
      reloadOnOnline={false}
    >
      <QueryClientProvider client={queryClient}>
        <InstallPromptListener />
        <GlassBridge>{children}</GlassBridge>
      </QueryClientProvider>
    </SerwistProvider>
  );
}

const getServerTheme = (): Theme => "dark";

/**
 * Glassy UI's provider (ADR-015), fed our theme. It loads the glass
 * stylesheet and keeps `data-lg-*` on <html> in step with the system's
 * reduced-transparency, reduced-motion and touch settings. We never call its
 * `setPreferences`, so it stores nothing; our theme stays the only source
 * (`data-theme`, mirrored to `data-lg-theme` before paint by the boot script).
 */
function GlassBridge({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribeToTheme, getActiveTheme, getServerTheme);
  return <GlassProvider defaultTheme={theme}>{children}</GlassProvider>;
}
