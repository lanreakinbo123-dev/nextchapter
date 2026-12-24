import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import {
  applyAccountCookie,
  ensureAccountTables,
  normalizeEmail,
  validEmail,
  verifyPassword,
} from "@/lib/account-auth";

export const dynamic = "force-dynamic";

const attempts = new Map<string, { count: number; resetAt: number }>();

function rateLimited(req: NextRequest): boolean {
  const key = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now > current.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  current.count += 1;
  return current.count > 20;
}

export async function POST(req: NextRequest) {
  if (rateLimited(req)) {
    return NextResponse.json({ error: "Too many login attempts. Please wait a few minutes." }, { status: 429 });
  }

  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }

  const email = normalizeEmail(body.email || "");
  const password = body.password || "";
  if (!validEmail(email) || !password) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }

  try {
    await ensureAccountTables();
    const result = await pool.query("SELECT password_hash FROM accounts WHERE email = $1", [email]);
    const stored = result.rows[0]?.password_hash as string | null | undefined;
    if (!stored || !verifyPassword(password, stored)) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
  } catch (err) {
    console.error("Could not log in:", err);
    return NextResponse.json({ error: "Could not log in. Please try again." }, { status: 500 });
  }

  const res = NextResponse.json({ ok: true, email });
  applyAccountCookie(res, email);
  return res;
}
