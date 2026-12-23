import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import {
  applyAccountCookie,
  ensureAccountTables,
  hashPassword,
  normalizeEmail,
  validEmail,
  validPassword,
} from "@/lib/account-auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Enter your email and a password." }, { status: 400 });
  }

  const email = normalizeEmail(body.email || "");
  const password = body.password || "";
  if (!validEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!validPassword(password)) {
    return NextResponse.json({ error: "Create a password with at least 8 characters." }, { status: 400 });
  }

  try {
    await ensureAccountTables();
    const existing = await pool.query("SELECT id FROM accounts WHERE email = $1", [email]);
    if (existing.rowCount) {
      return NextResponse.json({ error: "That email already has an account. Log in with your password." }, { status: 409 });
    }
    await pool.query("INSERT INTO accounts (email, password_hash) VALUES ($1, $2)", [email, hashPassword(password)]);
  } catch (err) {
    console.error("Could not create account:", err);
    return NextResponse.json({ error: "Could not create the account. Please try again." }, { status: 500 });
  }

  const res = NextResponse.json({ ok: true, email });
  applyAccountCookie(res, email);
  return res;
}
