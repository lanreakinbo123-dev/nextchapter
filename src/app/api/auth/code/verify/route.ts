import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { applyAccountCookie, ensureAccountTables, normalizeEmail, validEmail } from "@/lib/account-auth";
import {
  LOGIN_CODE_MAX_VERIFY_ATTEMPTS,
  consumeLoginCode,
  findActiveLoginCode,
  incrementLoginCodeAttempts,
  loginCodeMatches,
  validLoginCode,
} from "@/lib/login-code";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: { email?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Enter your email and the code from the email." }, { status: 400 });
  }

  const email = normalizeEmail(body.email || "");
  const code = (body.code || "").trim();
  if (!validEmail(email) || !validLoginCode(code)) {
    return NextResponse.json({ error: "Enter your email and the 6-digit code." }, { status: 400 });
  }

  try {
    await ensureAccountTables();
    const active = await findActiveLoginCode(email);
    if (!active) {
      return NextResponse.json({ error: "That code is invalid or has expired. Request a new one." }, { status: 401 });
    }
    if (active.expiresAt.getTime() <= Date.now()) {
      await consumeLoginCode(active.id);
      return NextResponse.json({ error: "That code has expired. Request a new one." }, { status: 401 });
    }
    if (active.verifyAttempts >= LOGIN_CODE_MAX_VERIFY_ATTEMPTS) {
      await consumeLoginCode(active.id);
      return NextResponse.json({ error: "That code is invalid or has expired. Request a new one." }, { status: 401 });
    }

    const attempts = await incrementLoginCodeAttempts(active.id);
    if (!loginCodeMatches(email, code, active.codeHash)) {
      if (attempts >= LOGIN_CODE_MAX_VERIFY_ATTEMPTS) {
        await consumeLoginCode(active.id);
      }
      return NextResponse.json({ error: "That code is incorrect. Check the email and try again." }, { status: 401 });
    }

    await consumeLoginCode(active.id);
    await pool.query(
      `INSERT INTO accounts (email, password_hash)
       VALUES ($1, NULL)
       ON CONFLICT (email) DO NOTHING`,
      [email]
    );
  } catch (err) {
    console.error("Could not verify login code:", err);
    return NextResponse.json({ error: "Could not log in. Please try again." }, { status: 500 });
  }

  const res = NextResponse.json({ ok: true, email });
  applyAccountCookie(res, email);
  return res;
}
