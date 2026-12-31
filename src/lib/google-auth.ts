import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPaystackSecret } from "@/lib/payment";
import { normalizeEmail, validEmail } from "@/lib/account-auth";

export const GOOGLE_OAUTH_COOKIE = "nc_google_oauth";
const OAUTH_TTL_MS = 10 * 60 * 1000;

export type GoogleOAuthState = {
  state: string;
  verifier: string;
  exp: number;
  next?: string;
};

export function safeNextPath(value: string | null | undefined): string | undefined {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("://")) return undefined;
  return value;
}

export type GoogleProfile = {
  email: string;
  emailVerified: boolean;
  sub: string;
};

function googleSecret(): string {
  return (process.env.PAYMENT_SESSION_SECRET || "").trim() || getPaystackSecret() || "nextchapter-local-account-session";
}

export function getGoogleClientId(): string {
  return (process.env.GOOGLE_CLIENT_ID || "").trim();
}

export function getGoogleClientSecret(): string {
  return (process.env.GOOGLE_CLIENT_SECRET || "").trim();
}

export function isGoogleAuthConfigured(): boolean {
  return getGoogleClientId().length > 0 && getGoogleClientSecret().length > 0;
}

export function googleAuthUrl(): string {
  return (process.env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth").replace(/\/$/, "");
}

export function googleTokenUrl(): string {
  return (process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token").replace(/\/$/, "");
}

export function googleUserinfoUrl(): string {
  return (process.env.GOOGLE_USERINFO_URL || "https://openidconnect.googleapis.com/v1/userinfo").replace(/\/$/, "");
}

function firstHeaderValue(value: string | null): string {
  return (value || "").split(",")[0].trim();
}

export function requestProto(req: NextRequest): string {
  return (
    firstHeaderValue(req.headers.get("x-forwarded-proto")) ||
    req.nextUrl.protocol.replace(":", "") ||
    "http"
  );
}

export function requestHost(req: NextRequest): string {
  return (
    firstHeaderValue(req.headers.get("x-forwarded-host")) ||
    firstHeaderValue(req.headers.get("host")) ||
    req.nextUrl.host
  );
}

export function requestOrigin(req: NextRequest): string {
  return `${requestProto(req)}://${requestHost(req)}`;
}

export function googleRedirectUri(req: NextRequest): string {
  const override = (process.env.GOOGLE_REDIRECT_URI || "").trim();
  if (override) return override;
  const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
  if (appUrl) return `${appUrl}/api/auth/google/callback`;
  return `${requestOrigin(req)}/api/auth/google/callback`;
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function createOAuthState(): string {
  return randomBytes(24).toString("base64url");
}

function sign(payload: string): string {
  return createHmac("sha256", googleSecret()).update(payload).digest("base64url");
}

export function encodeGoogleOAuthCookie(value: GoogleOAuthState): string {
  const payload = Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeGoogleOAuthCookie(value: string | undefined | null): GoogleOAuthState | null {
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as GoogleOAuthState;
    if (!parsed?.state || !parsed.verifier || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function requestIsHttps(req: NextRequest): boolean {
  return requestProto(req) === "https";
}

export function applyGoogleOAuthCookie(res: NextResponse, value: GoogleOAuthState, secure: boolean): void {
  res.cookies.set({
    name: GOOGLE_OAUTH_COOKIE,
    value: encodeGoogleOAuthCookie(value),
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: Math.floor(OAUTH_TTL_MS / 1000),
  });
}

export function clearGoogleOAuthCookie(res: NextResponse, secure: boolean): void {
  res.cookies.set({
    name: GOOGLE_OAUTH_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
}

export function googleOAuthExpiry(): number {
  return Date.now() + OAUTH_TTL_MS;
}

export function studioRedirect(req: NextRequest, errorCode?: string, nextPath?: string): URL {
  const safeNext = safeNextPath(nextPath);
  const url = new URL(safeNext || "/", requestOrigin(req));
  if (errorCode) url.searchParams.set("auth_error", errorCode);
  if (!safeNext) url.hash = "studio";
  return url;
}

export function googleAuthorizeUrl(opts: {
  clientId: string;
  redirectUri: string;
  state: string;
  challenge: string;
}): string {
  const url = new URL(googleAuthUrl());
  url.searchParams.set("client_id", opts.clientId);
  url.searchParams.set("redirect_uri", opts.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", opts.state);
  url.searchParams.set("code_challenge", opts.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export async function exchangeGoogleCode(opts: {
  code: string;
  redirectUri: string;
  verifier: string;
}): Promise<string> {
  const body = new URLSearchParams({
    code: opts.code,
    client_id: getGoogleClientId(),
    client_secret: getGoogleClientSecret(),
    redirect_uri: opts.redirectUri,
    grant_type: "authorization_code",
    code_verifier: opts.verifier,
  });
  const response = await fetch(googleTokenUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json().catch(() => null)) as { access_token?: string } | null;
  if (!response.ok || !json?.access_token) {
    throw new Error("Google token exchange failed");
  }
  return json.access_token;
}

function truthyVerified(value: unknown): boolean {
  return value === true || value === "true";
}

export async function fetchGoogleProfile(accessToken: string): Promise<GoogleProfile> {
  const response = await fetch(googleUserinfoUrl(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = (await response.json().catch(() => null)) as {
    email?: string;
    email_verified?: unknown;
    sub?: string;
  } | null;
  if (!response.ok || !json) {
    throw new Error("Google userinfo failed");
  }
  const email = normalizeEmail(json.email || "");
  if (!validEmail(email)) {
    throw new Error("Google did not return a usable email");
  }
  return {
    email,
    emailVerified: truthyVerified(json.email_verified),
    sub: String(json.sub || ""),
  };
}
