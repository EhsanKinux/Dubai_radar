import { jwtVerify, SignJWT } from "jose";

import type { SessionUser, UserRole } from "../types";

/**
 * Signs and verifies the session token. No `server-only` import and no
 * `next/headers` here, because `src/proxy.ts` uses this file too.
 */
export const SESSION_COOKIE = "dr_session";
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const ALGORITHM = "HS256";
const MIN_SECRET_LENGTH = 32;
const roles: readonly UserRole[] = ["user", "agent", "admin"];

let warnedAboutSecret = false;

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= MIN_SECRET_LENGTH) return new TextEncoder().encode(secret);

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `SESSION_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters. See .env.example.`,
    );
  }
  if (!warnedAboutSecret) {
    warnedAboutSecret = true;
    console.warn("SESSION_SECRET is not set; using an insecure development key. See .env.example.");
  }
  return new TextEncoder().encode("insecure-development-only-session-key");
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({ email: user.email, name: user.name, role: user.role })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

/** Returns the user if the token is authentic and unexpired, else `null`. */
export async function verifySessionToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: [ALGORITHM] });
    const { sub, email, name, role } = payload;
    if (
      typeof sub !== "string" ||
      typeof email !== "string" ||
      typeof name !== "string" ||
      !roles.includes(role as UserRole)
    ) {
      return null;
    }
    return { id: sub, email, name, role: role as UserRole };
  } catch {
    // Expired, tampered with, or signed with a rotated key.
    return null;
  }
}
