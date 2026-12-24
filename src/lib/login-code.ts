import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { pool } from "@/db";
import { getPaystackSecret } from "@/lib/payment";
import { normalizeEmail } from "@/lib/account-auth";

export const LOGIN_CODE_TTL_MS = 10 * 60 * 1000;
export const LOGIN_CODE_LENGTH = 6;
export const LOGIN_CODE_MAX_REQUESTS = 5;
export const LOGIN_CODE_REQUEST_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_CODE_MAX_VERIFY_ATTEMPTS = 5;

function loginCodeSecret(): string {
  return (process.env.PAYMENT_SESSION_SECRET || "").trim() || getPaystackSecret() || "nextchapter-local-account-session";
}

export function generateLoginCode(): string {
  return String(randomInt(0, 10 ** LOGIN_CODE_LENGTH)).padStart(LOGIN_CODE_LENGTH, "0");
}

export function validLoginCode(code: string): boolean {
  return new RegExp(`^\\d{${LOGIN_CODE_LENGTH}}$`).test(code.trim());
}

export function hashLoginCode(email: string, code: string): string {
  return createHmac("sha256", loginCodeSecret())
    .update(`${normalizeEmail(email)}:${code.trim()}`)
    .digest("hex");
}

export function loginCodeMatches(email: string, code: string, storedHash: string): boolean {
  const next = Buffer.from(hashLoginCode(email, code), "hex");
  const prev = Buffer.from(storedHash, "hex");
  return prev.length === next.length && timingSafeEqual(prev, next);
}

export async function countRecentLoginCodeRequests(email: string): Promise<number> {
  const windowMinutes = Math.round(LOGIN_CODE_REQUEST_WINDOW_MS / 60000);
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count
     FROM login_codes
     WHERE email = $1 AND created_at > NOW() - INTERVAL '${windowMinutes} minutes'`,
    [normalizeEmail(email)]
  );
  return Number(result.rows[0]?.count || 0);
}

export async function replaceActiveLoginCode(email: string, codeHash: string, expiresAt: Date): Promise<number> {
  const normalized = normalizeEmail(email);
  await pool.query(
    `UPDATE login_codes
     SET consumed_at = NOW()
     WHERE email = $1 AND consumed_at IS NULL`,
    [normalized]
  );
  const inserted = await pool.query(
    `INSERT INTO login_codes (email, code_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [normalized, codeHash, expiresAt.toISOString()]
  );
  return Number(inserted.rows[0].id);
}

export async function consumeLoginCode(id: number): Promise<void> {
  await pool.query(`UPDATE login_codes SET consumed_at = NOW() WHERE id = $1 AND consumed_at IS NULL`, [id]);
}

export async function findActiveLoginCode(email: string): Promise<{
  id: number;
  codeHash: string;
  expiresAt: Date;
  verifyAttempts: number;
} | null> {
  const result = await pool.query(
    `SELECT id, code_hash, expires_at, verify_attempts
     FROM login_codes
     WHERE email = $1 AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [normalizeEmail(email)]
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    codeHash: String(row.code_hash),
    expiresAt: new Date(row.expires_at),
    verifyAttempts: Number(row.verify_attempts || 0),
  };
}

export async function incrementLoginCodeAttempts(id: number): Promise<number> {
  const result = await pool.query(
    `UPDATE login_codes
     SET verify_attempts = verify_attempts + 1
     WHERE id = $1
     RETURNING verify_attempts`,
    [id]
  );
  return Number(result.rows[0]?.verify_attempts || 0);
}
