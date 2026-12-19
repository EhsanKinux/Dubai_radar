import "server-only";

import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

import type { SessionUser } from "../types";
import type { AuthService } from "./auth-service";

/**
 * Stand-in for the backend. Accounts live in this server process's memory:
 * they vanish on restart and are not shared between instances. Development
 * only; do not deploy with it.
 */
const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keyLength: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;

type StoredUser = SessionUser & { passwordHash: string };

type MockStore = { users: Map<string, StoredUser>; seeded?: Promise<void> };

// On `globalThis` so the accounts survive hot reloads in development.
const globalForMock = globalThis as typeof globalThis & { __drMockAuth?: MockStore };
const store: MockStore = (globalForMock.__drMockAuth ??= { users: new Map() });

const normalizeEmail = (email: string) => email.trim().toLowerCase();

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, keyHex] = stored.split(":");
  const key = await scryptAsync(password, Buffer.from(saltHex, "hex"), KEY_LENGTH);
  return timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}

function toSessionUser({ id, email, name, role }: StoredUser): SessionUser {
  return { id, email, name, role };
}

async function createUser(name: string, email: string, password: string): Promise<StoredUser> {
  const user: StoredUser = {
    id: randomUUID(),
    email,
    name,
    role: "user",
    passwordHash: await hashPassword(password),
  };
  store.users.set(email, user);
  return user;
}

/** Optional demo account from `.env.local` (see `.env.example`). */
function seedDemoUser(): Promise<void> {
  store.seeded ??= (async () => {
    const email = process.env.MOCK_AUTH_DEMO_EMAIL;
    const password = process.env.MOCK_AUTH_DEMO_PASSWORD;
    if (!email || !password) return;
    const normalized = normalizeEmail(email);
    if (!store.users.has(normalized)) await createUser("Demo User", normalized, password);
  })();
  return store.seeded;
}

/** Compared against when the email is unknown, so timing doesn't reveal it. */
let decoyHash: Promise<string> | undefined;

export const mockAuthService: AuthService = {
  async signIn({ email, password }) {
    await seedDemoUser();
    const user = store.users.get(normalizeEmail(email));
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? (await (decoyHash ??= hashPassword(randomUUID()))),
    );
    if (!user || !passwordMatches) return { ok: false, code: "invalid_credentials" };
    return { ok: true, user: toSessionUser(user) };
  },

  async signUp({ fullName, email, password }) {
    await seedDemoUser();
    const normalized = normalizeEmail(email);
    if (store.users.has(normalized)) return { ok: false, code: "email_taken" };
    const user = await createUser(fullName.trim(), normalized, password);
    return { ok: true, user: toSessionUser(user) };
  },
};
