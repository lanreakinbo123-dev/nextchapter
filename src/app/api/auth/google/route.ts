import { NextRequest, NextResponse } from "next/server";
import {
  applyGoogleOAuthCookie,
  createOAuthState,
  createPkcePair,
  getGoogleClientId,
  googleAuthorizeUrl,
  googleOAuthExpiry,
  googleRedirectUri,
  isGoogleAuthConfigured,
  requestIsHttps,
  safeNextPath,
  studioRedirect,
} from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isGoogleAuthConfigured()) {
    return NextResponse.redirect(studioRedirect(req, "google_unavailable"));
  }

  const { verifier, challenge } = createPkcePair();
  const state = createOAuthState();
  const redirectUri = googleRedirectUri(req);
  const authorize = googleAuthorizeUrl({
    clientId: getGoogleClientId(),
    redirectUri,
    state,
    challenge,
  });

  const res = NextResponse.redirect(authorize);
  applyGoogleOAuthCookie(
    res,
    { state, verifier, exp: googleOAuthExpiry(), next: safeNextPath(req.nextUrl.searchParams.get("next")) },
    requestIsHttps(req)
  );
  return res;
}
