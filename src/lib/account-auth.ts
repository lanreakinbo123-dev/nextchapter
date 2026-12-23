import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { getPaystackSecret } from "@/lib/payment";

export const ACCOUNT_COOKIE = "nc_account";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export type AccountSession = {
  email: string;
  exp: number;
};

let tablesReady: Promise<void> | null = null;

function accountSecret(): string {
  return (process.env.PAYMENT_SESSION_SECRET || "").trim() || getPaystackSecret() || "nextchapter-local-account-session";
}

export function ensureAccountTables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = pool
      .query(`
        CREATE TABLE IF NOT EXISTS accounts (
          id SERIAL PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        ALTER TABLE accounts ALTER COLUMN password_hash DROP NOT NULL;
        CREATE TABLE IF NOT EXISTS saved_drafts (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL,
          document_type TEXT NOT NULL,
          title TEXT NOT NULL,
          template TEXT,
          payload TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL,
          updated_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS saved_drafts_email_idx ON saved_drafts (email);
        CREATE TABLE IF NOT EXISTS login_codes (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL,
          code_hash TEXT NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          consumed_at TIMESTAMP,
          verify_attempts INTEGER DEFAULT 0 NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS login_codes_email_created_idx ON login_codes (email, created_at DESC);
      `)
      .then(() => undefined)
      .catch((err) => {
        tablesReady = null;
        throw err;
      });
  }
  return tablesReady;
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 64);
  const prev = Buffer.from(hash, "hex");
  return prev.length === next.length && timingSafeEqual(prev, next);
}

function sign(payload: string): string {
  return createHmac("sha256", accountSecret()).update(payload).digest("base64url");
}

export function encodeAccountCookie(session: AccountSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeAccountCookie(value: string | undefined | null): AccountSession | null {
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AccountSession;
    if (!parsed?.email || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readAccountSession(req: NextRequest): AccountSession | null {
  return decodeAccountCookie(req.cookies.get(ACCOUNT_COOKIE)?.value);
}

export function applyAccountCookie(res: NextResponse, email: string): void {
  const session = { email: normalizeEmail(email), exp: Date.now() + SESSION_MS };
  res.cookies.set({
    name: ACCOUNT_COOKIE,
    value: encodeAccountCookie(session),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_MS / 1000),
  });
}

export function clearAccountCookie(res: NextResponse): void {
  res.cookies.set({
    name: ACCOUNT_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128;
}
