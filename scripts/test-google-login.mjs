#!/usr/bin/env node
/**
 * Local Google / Gmail sign-in checks.
 * Starts a mock Google OAuth server and Next Chapter servers.
 *
 * Usage:
 *   node scripts/test-google-login.mjs
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const APP_PORT = Number(process.env.APP_PORT || 3020);
const APP_NO_GOOGLE_PORT = Number(process.env.APP_NO_GOOGLE_PORT || 3021);
const MOCK_PORT = Number(process.env.MOCK_GOOGLE_PORT || 4030);
const APP = `http://127.0.0.1:${APP_PORT}`;
const APP_NO_GOOGLE = `http://127.0.0.1:${APP_NO_GOOGLE_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";
const SESSION_SECRET = process.env.PAYMENT_SESSION_SECRET || "nextchapter-google-login-test";
const CLIENT_ID = "google-test-client-id";
const CLIENT_SECRET = "google-test-client-secret";

const codes = new Map();
let nextProfile = {
  email: "gmail.user@example.com",
  email_verified: true,
  sub: "google-sub-1",
};

function startMockGoogle() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://127.0.0.1:${MOCK_PORT}`);
    if (req.method === "GET" && url.pathname === "/o/oauth2/v2/auth") {
      const redirectUri = url.searchParams.get("redirect_uri") || "";
      const state = url.searchParams.get("state") || "";
      const code = `code_${Date.now()}_${Math.random().toString(16).slice(2)}`;
      codes.set(code, {
        redirectUri,
        challenge: url.searchParams.get("code_challenge") || "",
        profile: { ...nextProfile },
      });
      const next = new URL(redirectUri);
      next.searchParams.set("code", code);
      next.searchParams.set("state", state);
      res.writeHead(302, { Location: next.toString() });
      res.end();
      return;
    }
    if (req.method === "POST" && url.pathname === "/token") {
      const raw = await new Promise((resolve) => {
        const chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      });
      const body = new URLSearchParams(raw);
      const stored = codes.get(body.get("code") || "");
      if (
        !stored ||
        body.get("client_id") !== CLIENT_ID ||
        body.get("client_secret") !== CLIENT_SECRET ||
        body.get("grant_type") !== "authorization_code"
      ) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "invalid_grant" }));
        return;
      }
      codes.delete(body.get("code") || "");
      const token = `token_${stored.profile.email}`;
      tokenProfiles.set(token, stored.profile);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ access_token: token, token_type: "Bearer", expires_in: 3600 }));
      return;
    }
    if (req.method === "GET" && url.pathname === "/userinfo") {
      const auth = req.headers.authorization || "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      const profile = tokenProfiles.get(token);
      if (!profile) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "invalid_token" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(profile));
      return;
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not_found" }));
  });
  return new Promise((resolve) => server.listen(MOCK_PORT, "127.0.0.1", () => resolve(server)));
}

const tokenProfiles = new Map();

function startApp(port, extraEnv) {
  const child = spawn("npx", ["next", "start", "-p", String(port)], {
    cwd: ROOT,
    env: {
      ...process.env,
      DATABASE_URL,
      PAYMENT_SESSION_SECRET: SESSION_SECRET,
      ...extraEnv,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => process.stdout.write(chunk));
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  return child;
}

async function waitForApp(base) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await delay(1000);
  }
  throw new Error(`App did not become ready at ${base}`);
}

function cookieFrom(res, name) {
  const raw = res.headers.getSetCookie?.() || [];
  const match = raw.find((c) => c.startsWith(`${name}=`));
  return match ? match.split(";")[0] : "";
}

async function jsonFetch(base, pathName, options = {}) {
  const res = await fetch(`${base}${pathName}`, options);
  const text = await res.text();
  let body = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* plain */
  }
  return { res, body, text };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`PASS  ${message}`);
}

async function completeGoogleLogin(base, profile, extraHeaders = {}) {
  nextProfile = profile;
  const start = await fetch(`${base}/api/auth/google`, { redirect: "manual" });
  const oauthCookie = cookieFrom(start, "nc_google_oauth");
  const googleLocation = start.headers.get("location") || "";
  assert(start.status === 307 || start.status === 302, `Google start redirects (got ${start.status})`);
  assert(googleLocation.includes("/o/oauth2/v2/auth"), "Google start sends the browser to the Google consent URL");
  assert(Boolean(oauthCookie), "Google start sets a short-lived OAuth cookie");

  const google = await fetch(googleLocation, { redirect: "manual" });
  const callbackLocation = google.headers.get("location") || "";
  assert(callbackLocation.includes("/api/auth/google/callback"), "mock Google returns to the callback URL");

  const callback = await fetch(callbackLocation, {
    redirect: "manual",
    headers: { Cookie: oauthCookie, ...extraHeaders },
  });
  return callback;
}

async function main() {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const mock = await startMockGoogle();
  const app = startApp(APP_PORT, {
    GOOGLE_CLIENT_ID: CLIENT_ID,
    GOOGLE_CLIENT_SECRET: CLIENT_SECRET,
    GOOGLE_AUTH_URL: `http://127.0.0.1:${MOCK_PORT}/o/oauth2/v2/auth`,
    GOOGLE_TOKEN_URL: `http://127.0.0.1:${MOCK_PORT}/token`,
    GOOGLE_USERINFO_URL: `http://127.0.0.1:${MOCK_PORT}/userinfo`,
    GOOGLE_REDIRECT_URI: `${APP}/api/auth/google/callback`,
  });
  const appNoGoogle = startApp(APP_NO_GOOGLE_PORT, {
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
  });

  try {
    await waitForApp(APP);
    await waitForApp(APP_NO_GOOGLE);

    const missing = await fetch(`${APP_NO_GOOGLE}/api/auth/google`, { redirect: "manual" });
    const missingLocation = missing.headers.get("location") || "";
    assert(missing.status === 307 || missing.status === 302, "missing Google credentials still redirect");
    assert(missingLocation.includes("auth_error=google_unavailable"), "missing Google credentials fail gracefully");

    const meMissing = await jsonFetch(APP_NO_GOOGLE, "/api/auth/me");
    assert(meMissing.body.googleEnabled === false, "Gmail stays unavailable when credentials are missing");

    const passwordEmail = `password.google.${Date.now()}@example.com`;
    const registered = await fetch(`${APP_NO_GOOGLE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordEmail, password: "password12" }),
    });
    const passwordCookie = cookieFrom(registered, "nc_account");
    assert(registered.status === 200, "password registration still works without Google credentials");
    assert(Boolean(passwordCookie), "password registration still sets the account cookie");

    const passwordLogin = await fetch(`${APP_NO_GOOGLE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordEmail, password: "password12" }),
    });
    assert(passwordLogin.status === 200, "password login still works without Google credentials");

    const meGoogle = await jsonFetch(APP, "/api/auth/me");
    assert(meGoogle.body.googleEnabled === true, "Gmail is available when credentials are set");

    const gmailEmail = `gmail.${Date.now()}@example.com`;
    const firstLogin = await completeGoogleLogin(APP, {
      email: gmailEmail,
      email_verified: true,
      sub: `sub-${gmailEmail}`,
    });
    const firstCookie = cookieFrom(firstLogin, "nc_account");
    const firstLocation = firstLogin.headers.get("location") || "";
    assert(firstLogin.status === 307 || firstLogin.status === 302, "Google callback redirects back to the studio");
    nextProfile = {
      email: `gmail.next.${Date.now()}@example.com`,
      email_verified: true,
      sub: `sub-next-${Date.now()}`,
    };
    const nextStart = await fetch(`${APP}/api/auth/google?next=${encodeURIComponent("/supporting-statement-generator")}`, { redirect: "manual" });
    const nextCookie = cookieFrom(nextStart, "nc_google_oauth");
    const nextGoogle = await fetch(nextStart.headers.get("location") || "", { redirect: "manual" });
    const nextCallback = await fetch(nextGoogle.headers.get("location") || "", {
      redirect: "manual",
      headers: { Cookie: nextCookie },
    });
    const nextLocation = nextCallback.headers.get("location") || "";
    assert(nextLocation.includes("/supporting-statement-generator"), "Google sign-in returns to the paid service that started login");
    assert(!nextLocation.includes("auth_error="), "Google return path does not add an auth error");
    for (const nextPath of ["/linkedin-profile-optimiser", "/pricing", "/build/cv?step=finalise"]) {
      nextProfile = {
        email: `gmail.next.${Date.now()}.${Math.random().toString(16).slice(2)}@example.com`,
        email_verified: true,
        sub: `sub-next-${Date.now()}`,
      };
      const extraStart = await fetch(`${APP}/api/auth/google?next=${encodeURIComponent(nextPath)}`, { redirect: "manual" });
      const extraCookie = cookieFrom(extraStart, "nc_google_oauth");
      const extraGoogle = await fetch(extraStart.headers.get("location") || "", { redirect: "manual" });
      const extraCallback = await fetch(extraGoogle.headers.get("location") || "", {
        redirect: "manual",
        headers: { Cookie: extraCookie },
      });
      const extraLocation = extraCallback.headers.get("location") || "";
      assert(extraLocation.includes(nextPath), `Google sign-in returns to ${nextPath}`);
    }
    assert(!firstLocation.includes("auth_error="), "verified Google sign-in does not return an error");
    assert(Boolean(firstCookie), "Google sign-in sets the existing account cookie");

    const me = await jsonFetch(APP, "/api/auth/me", { headers: { Cookie: firstCookie } });
    assert(me.body.loggedIn === true && me.body.email === gmailEmail, "session cookie is accepted after Google sign-in");

    const created = await pool.query("SELECT email, password_hash FROM accounts WHERE email = $1", [gmailEmail]);
    assert(created.rowCount === 1, "Google sign-in creates the account when it does not exist");
    assert(created.rows[0].password_hash == null, "Google-created account does not invent a password");

    const saved = await jsonFetch(APP, "/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: firstCookie },
      body: JSON.stringify({
        documentType: "cv",
        title: "Gmail draft",
        template: "classic",
        payload: { outputTitle: "Gmail draft" },
      }),
    });
    assert(saved.res.status === 200 && saved.body.id, "Google sign-in can save a draft");

    await jsonFetch(APP, "/api/auth/logout", { method: "POST", headers: { Cookie: firstCookie } });
    const secondLogin = await completeGoogleLogin(APP, {
      email: gmailEmail,
      email_verified: true,
      sub: `sub-${gmailEmail}`,
    });
    const secondCookie = cookieFrom(secondLogin, "nc_account");
    const drafts = await jsonFetch(APP, "/api/drafts", { headers: { Cookie: secondCookie } });
    assert(
      Array.isArray(drafts.body.drafts) && drafts.body.drafts.some((draft) => draft.title === "Gmail draft"),
      "Google sign-in still shows saved drafts"
    );

    const existingEmail = `existing.google.${Date.now()}@example.com`;
    const existingAccount = await fetch(`${APP}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: existingEmail, password: "password12" }),
    });
    const existingCookie = cookieFrom(existingAccount, "nc_account");
    await jsonFetch(APP, "/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: existingCookie },
      body: JSON.stringify({
        documentType: "cover_letter",
        title: "Password draft",
        payload: { outputTitle: "Password draft" },
      }),
    });
    const matched = await completeGoogleLogin(APP, {
      email: existingEmail,
      email_verified: true,
      sub: `sub-${existingEmail}`,
    });
    const matchedCookie = cookieFrom(matched, "nc_account");
    const matchedDrafts = await jsonFetch(APP, "/api/drafts", { headers: { Cookie: matchedCookie } });
    assert(
      Array.isArray(matchedDrafts.body.drafts) && matchedDrafts.body.drafts.some((draft) => draft.title === "Password draft"),
      "Google sign-in matches an existing account by verified email so drafts stay attached"
    );
    const stillPassword = await fetch(`${APP}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: existingEmail, password: "password12" }),
    });
    assert(stillPassword.status === 200, "password login still works after Google sign-in is enabled");

    const unverified = await completeGoogleLogin(APP, {
      email: `unverified.${Date.now()}@example.com`,
      email_verified: false,
      sub: "unverified-sub",
    });
    const unverifiedLocation = unverified.headers.get("location") || "";
    assert(unverifiedLocation.includes("auth_error=google_unverified"), "unverified Google email is rejected");
    assert(!cookieFrom(unverified, "nc_account"), "unverified Google email does not set a session cookie");

    const start = await fetch(`${APP}/api/auth/google`, { redirect: "manual" });
    const oauthCookie = cookieFrom(start, "nc_google_oauth");
    const badState = await fetch(`${APP}/api/auth/google/callback?code=abc&state=wrong`, {
      redirect: "manual",
      headers: { Cookie: oauthCookie },
    });
    assert((badState.headers.get("location") || "").includes("auth_error=google_state"), "mismatched OAuth state is rejected");

    const denied = await fetch(`${APP}/api/auth/google/callback?error=access_denied`, { redirect: "manual" });
    assert((denied.headers.get("location") || "").includes("auth_error=google_denied"), "cancelled Google consent fails gracefully");

    const proxiedApex = await fetch(`${APP}/api/auth/google/callback?error=access_denied`, {
      redirect: "manual",
      headers: {
        Host: "localhost:8080",
        "X-Forwarded-Host": "nextchaptercv.com",
        "X-Forwarded-Proto": "https",
      },
    });
    const proxiedApexLocation = proxiedApex.headers.get("location") || "";
    assert(
      proxiedApexLocation.startsWith("https://nextchaptercv.com/?auth_error=google_denied"),
      "proxied apex callback returns to the public site"
    );
    assert(!proxiedApexLocation.includes("localhost"), "proxied apex callback does not redirect to localhost");

    const proxiedWww = await fetch(`${APP}/api/auth/google/callback`, {
      redirect: "manual",
      headers: {
        Host: "localhost:8080",
        "X-Forwarded-Host": "www.nextchaptercv.com",
        "X-Forwarded-Proto": "https",
      },
    });
    const proxiedWwwLocation = proxiedWww.headers.get("location") || "";
    assert(
      proxiedWwwLocation.startsWith("https://www.nextchaptercv.com/?auth_error=google_state"),
      "proxied www callback returns to the www public site"
    );
    assert(!proxiedWwwLocation.includes("localhost"), "proxied www callback does not redirect to localhost");

    const proxiedSuccess = await completeGoogleLogin(
      APP,
      {
        email: `gmail.proxy.${Date.now()}@example.com`,
        email_verified: true,
        sub: `sub-proxy-${Date.now()}`,
      },
      {
        Host: "localhost:8080",
        "X-Forwarded-Host": "nextchaptercv.com",
        "X-Forwarded-Proto": "https",
      }
    );
    const proxiedSuccessLocation = proxiedSuccess.headers.get("location") || "";
    assert(proxiedSuccess.status === 307 || proxiedSuccess.status === 302, "proxied Google success still redirects");
    assert(
      proxiedSuccessLocation.startsWith("https://nextchaptercv.com/") && proxiedSuccessLocation.includes("#studio"),
      "proxied Google success returns to the public studio"
    );
    assert(!proxiedSuccessLocation.includes("localhost"), "proxied Google success does not redirect to localhost");
    assert(!proxiedSuccessLocation.includes("auth_error="), "proxied Google success does not return an error");

    console.log("\nAll Google sign-in checks passed.");
  } finally {
    mock.close();
    app.kill("SIGTERM");
    appNoGoogle.kill("SIGTERM");
    await pool.end();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("FAIL ", err.message || err);
    process.exit(1);
  });
