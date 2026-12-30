import type { D1Database } from "@cloudflare/workers-types";
import { UserError } from "./http";

const SESSION_DAYS = 90;
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export type AccountKind = "office" | "staff";

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (value: string) =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));

/**
 * The browser sends a slow PBKDF2 hash of the password (src/lib/password.ts), never the password itself.
 * That slow step can't run here: the free plan allows about 10 ms of CPU per request. Hashing the result
 * once more with a random salt means a leaked database can't be used to sign in.
 */
export function readPasswordKey(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9a-f]{64}$/.test(value)) throw new UserError("Please type the password again.");
  return value;
}

export async function newCredentials(key: string) {
  const salt = randomHex(16);
  return { salt, hash: await sha256(salt + key) };
}

/** Checks the password, locking the account for a while after repeated failures. */
export async function checkPassword(db: D1Database, accountId: string, key: string, wrong: string) {
  const now = new Date();
  // One statement counts the attempt before checking it, so parallel guesses can't share a count.
  const account = await db
    .prepare(
      `UPDATE accounts SET
         failed_attempts = CASE WHEN locked_until IS NULL THEN failed_attempts + 1 ELSE 1 END,
         locked_until = CASE WHEN locked_until IS NULL AND failed_attempts + 1 >= ?2 THEN ?3 END
       WHERE id = ?1 AND (locked_until IS NULL OR locked_until <= ?4)
       RETURNING salt, password_hash, locked_until`
    )
    .bind(accountId, MAX_ATTEMPTS, new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString(), now.toISOString())
    .first<{ salt: string; password_hash: string; locked_until: string | null }>();
  const locked = `Too many wrong tries. Wait ${LOCK_MINUTES} minutes, or ask the office to reset your password.`;

  if (!account) {
    const exists = await db.prepare("SELECT 1 FROM accounts WHERE id = ?").bind(accountId).first();
    throw new UserError(exists ? locked : wrong);
  }
  if ((await sha256(account.salt + key)) !== account.password_hash) {
    throw new UserError(account.locked_until ? locked : wrong);
  }
  await db.prepare("UPDATE accounts SET failed_attempts = 0, locked_until = NULL WHERE id = ?").bind(accountId).run();
}

const cookieName = (kind: AccountKind) => `${kind}_session`;

function readToken(request: Request, kind: AccountKind): string | null {
  const match = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${cookieName(kind)}=([0-9a-f]{64})(?:;|$)`));
  return match?.[1] ?? null;
}

const cookie = (kind: AccountKind, value: string, maxAge: number) =>
  `${cookieName(kind)}=${value}; Path=/api; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

/** Signs the person in and returns the cookie to set. Only the token's hash is stored. */
export async function startSession(db: D1Database, kind: AccountKind, accountId: string): Promise<string> {
  const token = randomHex(32);
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE account_id = ? AND expires_at < ?").bind(accountId, new Date(now).toISOString()),
    db
      .prepare("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)")
      .bind(await sha256(token), accountId, new Date(now + SESSION_DAYS * 86_400_000).toISOString()),
  ]);
  return cookie(kind, token, SESSION_DAYS * 86_400);
}

export async function endSession(db: D1Database, request: Request, kind: AccountKind): Promise<string> {
  const token = readToken(request, kind);
  if (token) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  return cookie(kind, "", 0);
}

/** The signed-in account's own part of its id (email or employee id), or null. */
export async function getSession(db: D1Database, request: Request, kind: AccountKind): Promise<string | null> {
  const token = readToken(request, kind);
  if (!token) return null;
  const session = await db
    .prepare("SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?")
    .bind(await sha256(token), new Date().toISOString())
    .first<{ account_id: string }>();
  return session?.account_id.startsWith(`${kind}:`) ? session.account_id.slice(kind.length + 1) : null;
}
