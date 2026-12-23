/** Single source of truth for internal paths. Never hardcode a path in UI. */
export const routes = {
  home: "/",
  search: "/search",
  map: "/map",
  saved: "/saved",
  profile: "/profile",
  profileDevices: "/profile/devices",
  plus: "/plus",
  property: (id: string) => `/properties/${id}`,
  building: (id: string) => `/buildings/${encodeURIComponent(id)}`,
  /** One building in 3D (ADR-022), optionally opened at a floor. */
  building3d: (id: string, floor?: number) =>
    `/buildings/${encodeURIComponent(id)}/3d${floor ? `?floor=${floor}` : ""}`,
  /** Creek Harbour in 3D (ADR-023), optionally with one building picked out. */
  creekHarbour: (buildingId?: string) =>
    `/districts/creek-harbour${buildingId ? `?building=${encodeURIComponent(buildingId)}` : ""}`,
  welcome: "/welcome",
  signIn: "/sign-in",
  signUp: "/sign-up",
  googlePhone: "/sign-up/phone",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  verifyEmail: "/verify-email",
  confirmEmail: "/confirm-email",
  offline: "/~offline",
  api: {
    googleStart: "/api/auth/google/start",
    googleCallback: "/api/auth/google/callback",
    sessionEnded: "/api/auth/session-ended",
    accountExport: "/api/account/export",
    saved: "/api/saved",
  },
} as const;

/** The five places of the tab bar, in its order. */
export const tabRoutes = [routes.home, routes.search, routes.map, routes.saved, routes.profile] as const;

export const isTabRoute = (path: string) => (tabRoutes as readonly string[]).includes(path);

/** Signed-in users are redirected away from these by `src/proxy.ts`. */
export const guestOnlyRoutes = [routes.signIn, routes.signUp, routes.googlePhone] as const;

/**
 * Only signed-in people may open these (and anything below them). Others are
 * sent to sign-up and brought back afterwards. Keep in step with the matcher
 * in `src/proxy.ts`.
 */
export const membersOnlyRoutes = [
  routes.saved,
  routes.profile,
  routes.plus,
  "/properties",
  "/buildings",
  "/districts",
] as const;

/** Whether a path is one of these pages or lies below one. */
export const isUnder = (path: string, pages: readonly string[]) =>
  pages.some((page) => path === page || path.startsWith(`${page}/`));

/**
 * Pages to read and scroll: all of the app but the map and the 3D models, where
 * a drag moves what is shown, and the pages around it (signing in, the
 * introduction).
 */
export const isReadingPage = (path: string) =>
  (isTabRoute(path) || isUnder(path, membersOnlyRoutes)) &&
  path !== routes.map &&
  !path.endsWith("/3d") &&
  !isUnder(path, ["/districts"]);

/** What the auth pages read from their address (`?gate=1&next=/saved`, `?error=google`). */
export const authQuery = { gate: "gate", next: "next", error: "error", token: "token" } as const;

/** Sign-in or sign-up for someone who wanted a members-only page. The page travels along. */
export const authGate = (page: typeof routes.signIn | typeof routes.signUp, wanted: string) =>
  `${page}?${authQuery.gate}=1&${authQuery.next}=${encodeURIComponent(wanted)}`;

/** `?notice=` values the app shell shows as a short message (`NoticeHost`). */
export const notices = {
  signedOut: "signed-out",
  accountDeleted: "account-deleted",
} as const;

export const noticeQuery = "notice";
