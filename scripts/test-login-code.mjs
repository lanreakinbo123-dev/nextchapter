#!/usr/bin/env node
/**
 * Local login-code checks.
 * Starts a mock Resend API and a Next Chapter server.
 *
 * Usage:
 *   node scripts/test-login-code.mjs
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const APP_PORT = Number(process.env.APP_PORT || 3010);
const APP_NO_EMAIL_PORT = Number(process.env.APP_NO_EMAIL_PORT || 3011);
const MOCK_PORT = Number(process.env.MOCK_RESEND_PORT || 4020);
const APP = `http://127.0.0.1:${APP_PORT}`;
const APP_NO_EMAIL = `http://127.0.0.1:${APP_NO_EMAIL_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";
const SESSION_SECRET = process.env.PAYMENT_SESSION_SECRET || "nextchapter-login-code-test";

const sent = [];

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function startMockResend() {
  const server = createServer(async (req, res) => {
    const auth = req.headers.authorization || "";
    if (auth !== "Bearer re_test_local_mock_only") {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "Invalid key" }));
      return;
    }
    const url = new URL(req.url || "/", `http://127.0.0.1:${MOCK_PORT}`);
    if (req.method === "POST" && url.pathname === "/emails") {
      const parsed = JSON.parse((await readBody(req)) || "{}");
      sent.push(parsed);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ id: `email_${sent.length}` }));
      return;
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Not found" }));
  });
  return new Promise((resolve) => server.listen(MOCK_PORT, "127.0.0.1", () => resolve(server)));
}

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

async function jsonFetch(base, path, options = {}) {
  const res = await fetch(`${base}${path}`, options);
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

function latestCodeFor(email) {
  const message = [...sent].reverse().find((item) => (item.to || []).includes(email));
  const match = String(message?.text || message?.html || "").match(/\b(\d{6})\b/);
  return match ? match[1] : "";
}

async function main() {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const mock = await startMockResend();
  const app = startApp(APP_PORT, {
    RESEND_API_KEY: "re_test_local_mock_only",
    EMAIL_FROM: "Next Chapter <login@nextchaptercv.com>",
    RESEND_API_BASE: `http://127.0.0.1:${MOCK_PORT}`,
  });
  const appNoEmail = startApp(APP_NO_EMAIL_PORT, {
    RESEND_API_KEY: "",
    EMAIL_FROM: "",
  });

  try {
    await waitForApp(APP);
    await waitForApp(APP_NO_EMAIL);

    const missingKey = await jsonFetch(APP_NO_EMAIL, "/api/auth/code/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nobody@example.com" }),
    });
    assert(missingKey.res.status === 503, `missing RESEND_API_KEY returns 503 (got ${missingKey.res.status})`);
    assert(
      String(missingKey.body.error || "").includes("Log in with your password"),
      "missing email config tells the person to use password login"
    );

    const passwordEmail = `password.${Date.now()}@example.com`;
    const registered = await fetch(`${APP_NO_EMAIL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordEmail, password: "password12" }),
    });
    const registeredBody = await registered.json();
    const passwordCookie = cookieFrom(registered, "nc_account");
    assert(registered.status === 200 && registeredBody.email === passwordEmail, "password registration still works without Resend");
    assert(Boolean(passwordCookie), "password registration still sets the account cookie");

    const passwordLogin = await fetch(`${APP_NO_EMAIL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordEmail, password: "password12" }),
    });
    assert(passwordLogin.status === 200, "password login still works without Resend");

    const otpEmail = `otp.${Date.now()}@example.com`;
    const requested = await jsonFetch(APP, "/api/auth/code/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: otpEmail }),
    });
    assert(requested.res.status === 200 && requested.body.ok, "code request succeeds when Resend is configured");
    assert(sent.length >= 1, "Resend API received the login email");
    assert(sent[0].from === "Next Chapter <login@nextchaptercv.com>", "email uses EMAIL_FROM");
    const code = latestCodeFor(otpEmail);
    assert(/^\d{6}$/.test(code), "email contains a 6-digit code");

    const stored = await pool.query(
      `SELECT code_hash, expires_at, consumed_at FROM login_codes WHERE email = $1 ORDER BY created_at DESC LIMIT 1`,
      [otpEmail]
    );
    assert(stored.rowCount === 1, "login code row is stored");
    assert(stored.rows[0].code_hash !== code, "login code is stored hashed");
    assert(!stored.rows[0].consumed_at, "new login code is unused");
    const ttlMs = new Date(stored.rows[0].expires_at).getTime() - Date.now();
    assert(ttlMs > 8 * 60 * 1000 && ttlMs <= 10 * 60 * 1000 + 5000, "login code expires in about 10 minutes");

    const wrong = await jsonFetch(APP, "/api/auth/code/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: otpEmail, code: "000000" }),
    });
    assert(wrong.res.status === 401, "wrong login code is rejected");

    const verified = await fetch(`${APP}/api/auth/code/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: otpEmail, code }),
    });
    const verifiedBody = await verified.json();
    const otpCookie = cookieFrom(verified, "nc_account");
    assert(verified.status === 200 && verifiedBody.email === otpEmail, "correct login code signs the person in");
    assert(Boolean(otpCookie), "code login sets the existing account cookie");

    const me = await jsonFetch(APP, "/api/auth/me", { headers: { Cookie: otpCookie } });
    assert(me.body.loggedIn === true && me.body.email === otpEmail, "session cookie is accepted after code login");

    const reused = await jsonFetch(APP, "/api/auth/code/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: otpEmail, code }),
    });
    assert(reused.res.status === 401, "login code is single use");

    const saved = await jsonFetch(APP, "/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: otpCookie },
      body: JSON.stringify({
        documentType: "cv",
        title: "OTP draft",
        template: "classic",
        payload: { outputTitle: "OTP draft" },
      }),
    });
    assert(saved.res.status === 200 && saved.body.id, "code login can save a draft");

    await jsonFetch(APP, "/api/auth/logout", { method: "POST", headers: { Cookie: otpCookie } });
    const requestedAgain = await jsonFetch(APP, "/api/auth/code/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: otpEmail }),
    });
    assert(requestedAgain.res.status === 200, "existing account can request another code");
    const secondCode = latestCodeFor(otpEmail);
    const secondLogin = await fetch(`${APP}/api/auth/code/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: otpEmail, code: secondCode }),
    });
    const secondCookie = cookieFrom(secondLogin, "nc_account");
    const drafts = await jsonFetch(APP, "/api/drafts", { headers: { Cookie: secondCookie } });
    assert(
      Array.isArray(drafts.body.drafts) && drafts.body.drafts.some((draft) => draft.title === "OTP draft"),
      "code login still shows saved drafts"
    );

    const passwordDraftEmail = `drafts.${Date.now()}@example.com`;
    const passwordAccount = await fetch(`${APP}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordDraftEmail, password: "password12" }),
    });
    const passwordAccountCookie = cookieFrom(passwordAccount, "nc_account");
    await jsonFetch(APP, "/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: passwordAccountCookie },
      body: JSON.stringify({
        documentType: "cover_letter",
        title: "Password draft",
        payload: { outputTitle: "Password draft" },
      }),
    });
    await jsonFetch(APP, "/api/auth/code/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordDraftEmail }),
    });
    const passwordOtp = latestCodeFor(passwordDraftEmail);
    const passwordOtpLogin = await fetch(`${APP}/api/auth/code/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordDraftEmail, code: passwordOtp }),
    });
    const passwordOtpCookie = cookieFrom(passwordOtpLogin, "nc_account");
    const passwordDrafts = await jsonFetch(APP, "/api/drafts", { headers: { Cookie: passwordOtpCookie } });
    assert(
      Array.isArray(passwordDrafts.body.drafts) && passwordDrafts.body.drafts.some((draft) => draft.title === "Password draft"),
      "code login opens drafts saved on a password account"
    );

    const stillPassword = await fetch(`${APP}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: passwordDraftEmail, password: "password12" }),
    });
    assert(stillPassword.status === 200, "password login still works after code login is enabled");

    const rateEmail = `rate.${Date.now()}@example.com`;
    for (let i = 0; i < 5; i++) {
      const attempt = await jsonFetch(APP, "/api/auth/code/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: rateEmail }),
      });
      assert(attempt.res.status === 200, `code request ${i + 1} for one email is allowed`);
    }
    const limited = await jsonFetch(APP, "/api/auth/code/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: rateEmail }),
    });
    assert(limited.res.status === 429, `sixth code request for one email is rate limited (got ${limited.res.status})`);

    console.log("\nAll login-code checks passed.");
  } finally {
    mock.close();
    app.kill("SIGTERM");
    appNoEmail.kill("SIGTERM");
    await pool.end();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("FAIL ", err.message || err);
    process.exit(1);
  });
