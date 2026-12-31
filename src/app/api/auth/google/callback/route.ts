import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { applyAccountCookie, ensureAccountTables } from "@/lib/account-auth";
import {
  GOOGLE_OAUTH_COOKIE,
  clearGoogleOAuthCookie,
  decodeGoogleOAuthCookie,
  exchangeGoogleCode,
  fetchGoogleProfile,
  googleRedirectUri,
  isGoogleAuthConfigured,
  requestIsHttps,
  studioRedirect,
} from "@/lib/google-auth";

export const dynamic = "force-dynamic";

function fail(req: NextRequest, code: string) {
  const stored = decodeGoogleOAuthCookie(req.cookies.get(GOOGLE_OAUTH_COOKIE)?.value);
  const res = NextResponse.redirect(studioRedirect(req, code, stored?.next));
  clearGoogleOAuthCookie(res, requestIsHttps(req));
  return res;
}

export async function GET(req: NextRequest) {
  if (!isGoogleAuthConfigured()) {
    return fail(req, "google_unavailable");
  }

  const error = req.nextUrl.searchParams.get("error");
  if (error === "access_denied") {
    return fail(req, "google_denied");
  }
  if (error) {
    return fail(req, "google_failed");
  }

  const code = (req.nextUrl.searchParams.get("code") || "").trim();
  const state = (req.nextUrl.searchParams.get("state") || "").trim();
  const stored = decodeGoogleOAuthCookie(req.cookies.get(GOOGLE_OAUTH_COOKIE)?.value);
  if (!code || !state || !stored || stored.state !== state) {
    return fail(req, "google_state");
  }

  try {
    const accessToken = await exchangeGoogleCode({
      code,
      redirectUri: googleRedirectUri(req),
      verifier: stored.verifier,
    });
    const profile = await fetchGoogleProfile(accessToken);
    if (!profile.emailVerified) {
      return fail(req, "google_unverified");
    }

    await ensureAccountTables();
    await pool.query(
      `INSERT INTO accounts (email, password_hash)
       VALUES ($1, NULL)
       ON CONFLICT (email) DO NOTHING`,
      [profile.email]
    );

    const res = NextResponse.redirect(studioRedirect(req, undefined, stored?.next));
    applyAccountCookie(res, profile.email);
    clearGoogleOAuthCookie(res, requestIsHttps(req));
    return res;
  } catch (err) {
    console.error("Could not complete Google sign-in:", err);
    return fail(req, "google_failed");
  }
}
