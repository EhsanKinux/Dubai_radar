import { requireUser } from "@/entities/session/server/session";

/**
 * Renders nothing; sends anyone without a live session to sign-in and back
 * to `returnTo` afterwards. The proxy only looks for the cookie; this asks
 * the backend. Reads cookies: render inside <Suspense fallback={null}>.
 */
export async function AuthGate({ returnTo }: { returnTo: string }) {
  await requireUser(returnTo);
  return null;
}
