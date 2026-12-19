/** Single source of truth for internal paths. Never hardcode a path in UI. */
export const routes = {
  home: "/",
  search: "/search",
  map: "/map",
  saved: "/saved",
  profile: "/profile",
  plus: "/plus",
  property: (id: string) => `/properties/${id}`,
  welcome: "/welcome",
  signIn: "/sign-in",
  signUp: "/sign-up",
  offline: "/~offline",
} as const;

/** Signed-in users are redirected away from these by `src/proxy.ts`. */
export const guestOnlyRoutes = [routes.signIn, routes.signUp] as const;
