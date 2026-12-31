#!/usr/bin/env node
/**
 * Local payment-gate checks.
 * Starts a mock Paystack API, then expects a running Next Chapter server.
 *
 * Usage:
 *   node scripts/test-payment-gate.mjs
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const APP = process.env.APP_URL || "http://127.0.0.1:3000";
const MOCK_PORT = Number(process.env.MOCK_PAYSTACK_PORT || 4010);
const SECRET = process.env.PAYSTACK_SECRET_KEY || "sk_test_local_mock_only";
const LOGIN_EMAIL = process.env.PAYMENT_TEST_EMAIL || `paygate.${Date.now()}@example.com`;
const LOGIN_PASSWORD = "payment-gate-pass";

const successfulWeekly = {
  status: "success",
  reference: "nc_weekly_ok",
  amount: 500000,
  requested_amount: 500000,
  currency: "NGN",
  paid_at: new Date().toISOString(),
  customer: { id: 11, email: "paid.weekly@example.com", customer_code: "CUS_weekly" },
};

const successfulLegacyWeekly = {
  status: "success",
  reference: "nc_weekly_legacy_ok",
  amount: 700000,
  requested_amount: 700000,
  currency: "NGN",
  paid_at: new Date().toISOString(),
  customer: { id: 13, email: "paid.legacy.weekly@example.com", customer_code: "CUS_legacy_weekly" },
};

const expiredLegacyWeekly = {
  status: "success",
  reference: "nc_weekly_legacy_expired",
  amount: 700000,
  requested_amount: 700000,
  currency: "NGN",
  paid_at: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
  customer: { id: 14, email: "expired.legacy.weekly@example.com", customer_code: "CUS_legacy_expired" },
};

const failedTx = {
  status: "failed",
  reference: "nc_failed",
  amount: 500000,
  requested_amount: 500000,
  currency: "NGN",
  paid_at: new Date().toISOString(),
  customer: { id: 12, email: "failed@example.com" },
};

const initialized = new Map();

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function startMockPaystack() {
  const server = createServer(async (req, res) => {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${SECRET}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: false, message: "Invalid key" }));
      return;
    }
    const url = new URL(req.url || "/", `http://127.0.0.1:${MOCK_PORT}`);
    const pathname = decodeURIComponent(url.pathname);
    if (req.method === "POST" && pathname === "/transaction/initialize") {
      const parsed = JSON.parse((await readBody(req)) || "{}");
      initialized.set(parsed.reference, parsed);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: true,
          data: {
            authorization_url: `https://checkout.paystack.com/${parsed.reference}`,
            access_code: `acc_${parsed.reference}`,
            reference: parsed.reference,
          },
        })
      );
      return;
    }
    if (pathname === "/transaction/verify/nc_weekly_ok") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: true, data: successfulWeekly }));
      return;
    }
    if (pathname === "/transaction/verify/nc_weekly_legacy_ok") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: true, data: successfulLegacyWeekly }));
      return;
    }
    if (pathname === "/transaction/verify/nc_weekly_legacy_expired") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: true, data: expiredLegacyWeekly }));
      return;
    }
    if (pathname === "/transaction/verify/nc_failed") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: true, data: failedTx }));
      return;
    }
    if (pathname.startsWith("/transaction/verify/")) {
      const reference = pathname.slice("/transaction/verify/".length);
      const started = initialized.get(reference);
      if (started) {
        const failed = String(started.email || "").includes("fail");
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            status: true,
            data: {
              status: failed ? "failed" : "success",
              reference,
              amount: started.amount,
              requested_amount: started.amount,
              currency: "NGN",
              paid_at: new Date().toISOString(),
              customer: { id: 21, email: started.email },
            },
          })
        );
        return;
      }
    }
    if (pathname === "/customer/paid.weekly@example.com") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: true,
          data: { id: 11, email: "paid.weekly@example.com", transactions: [successfulWeekly], subscriptions: [] },
        })
      );
      return;
    }
    if (pathname === "/customer/paid.legacy.weekly@example.com") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: true,
          data: {
            id: 13,
            email: "paid.legacy.weekly@example.com",
            transactions: [successfulLegacyWeekly],
            subscriptions: [],
          },
        })
      );
      return;
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: false, message: "Not found" }));
  });
  return new Promise((resolve) => server.listen(MOCK_PORT, "127.0.0.1", () => resolve(server)));
}

async function waitForApp() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${APP}/api/payments/status`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await delay(1000);
  }
  throw new Error(`App did not become ready at ${APP}`);
}

function cookieFrom(res, name = "nc_download_access") {
  const raw = res.headers.getSetCookie?.() || [];
  const match = raw.find((c) => c.startsWith(`${name}=`));
  return match ? match.split(";")[0] : "";
}

async function loginForCheckout() {
  const register = await fetch(`${APP}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  if (!register.ok && register.status !== 409) {
    const body = await register.json().catch(() => ({}));
    throw new Error(body.error || `Could not register payment-gate user (${register.status})`);
  }
  const login = await fetch(`${APP}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  const cookie = cookieFrom(login, "nc_account");
  if (!login.ok || !cookie) throw new Error("Could not log in before checkout");
  return cookie;
}

async function jsonFetch(path, options = {}) {
  const res = await fetch(`${APP}${path}`, options);
  const text = await res.text();
  let body = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* binary or plain */
  }
  return { res, body, text };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`PASS  ${message}`);
}

async function main() {
  const mock = await startMockPaystack();
  await waitForApp();

  const unpaidExport = await jsonFetch("/api/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Unpaid", content: "Should not download", format: "pdf" }),
  });
  assert(unpaidExport.res.status === 402, `unpaid POST /api/export is 402 (got ${unpaidExport.res.status})`);

  const unpaidDocx = await jsonFetch("/api/export-docx", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Unpaid", content: "Should not download" }),
  });
  assert(unpaidDocx.res.status === 402, `unpaid POST /api/export-docx is 402 (got ${unpaidDocx.res.status})`);

  const unpaidGet = await jsonFetch("/api/export?token=anything");
  assert(unpaidGet.res.status === 402, `unpaid GET /api/export is 402 (got ${unpaidGet.res.status})`);

  const guestCheckout = await jsonFetch("/api/payments/initialize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plan: "weekly", email: "guest.checkout@example.com" }),
  });
  assert(guestCheckout.res.status === 401, `signed-out checkout is refused (got ${guestCheckout.res.status})`);

  const accountCookie = await loginForCheckout();

  const started = await jsonFetch("/api/payments/initialize", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: accountCookie },
    body: JSON.stringify({
      plan: "weekly",
      email: "return.weekly@example.com",
      format: "docx",
      documentType: "cover_letter",
      payload: {
        format: "docx",
        documentType: "cover_letter",
        outputTitle: "Return Cover Letter",
        outputContent: "Dear Hiring Team",
        exportPayload: { title: "Return Cover Letter", content: "Dear Hiring Team", format: "docx" },
      },
    }),
  });
  assert(started.res.status === 200 && started.body.authorizationUrl, "initialize returns a Paystack checkout URL");
  assert(started.body.amountKobo === 500000, "weekly initialize charges 500000 kobo");
  assert(String(started.body.callbackUrl || "").endsWith("/"), "initialize sets a site callback URL");
  const startedTx = initialized.get(started.body.reference);
  assert(startedTx?.callback_url === started.body.callbackUrl, "Paystack initialize receives the callback URL");
  assert(startedTx?.amount === 500000, "Paystack initialize receives the weekly amount");

  const monthly = await jsonFetch("/api/payments/initialize", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: accountCookie },
    body: JSON.stringify({ plan: "monthly", email: "return.monthly@example.com", format: "pdf", documentType: "cv", payload: { format: "pdf" } }),
  });
  assert(monthly.res.status === 200 && monthly.body.amountKobo === 2000000, "monthly initialize charges 2000000 kobo");

  const unpaidAfterInit = await jsonFetch("/api/export-docx", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Unpaid", content: "Still locked" }),
  });
  assert(unpaidAfterInit.res.status === 402, "starting checkout does not unlock downloads");

  const failedReturn = await jsonFetch("/api/payments/initialize", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: accountCookie },
    body: JSON.stringify({ plan: "weekly", email: "fail.return@example.com", format: "pdf", payload: { format: "pdf" } }),
  });
  const failedReturnClaim = await jsonFetch("/api/payments/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: failedReturn.body.reference }),
  });
  assert(failedReturnClaim.res.status === 402, "failed Paystack return does not unlock downloads");

  const paidReturn = await fetch(`${APP}/api/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: started.body.reference }),
  });
  const paidReturnBody = await paidReturn.json();
  const returnCookie = cookieFrom(paidReturn);
  assert(paidReturn.status === 200 && paidReturnBody.paid === true, "successful Paystack return verifies payment");
  assert(Boolean(returnCookie), "successful Paystack return sets the download cookie");
  assert(paidReturnBody.pending?.format === "docx", "successful return restores the pending Word format");
  assert(paidReturnBody.pending?.documentType === "cover_letter", "successful return restores the pending document type");
  assert(paidReturnBody.pending?.payload?.outputContent === "Dear Hiring Team", "successful return restores the pending document");

  const fakeClaim = await jsonFetch("/api/payments/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "not-a-real-payment" }),
  });
  assert(fakeClaim.res.status === 402, `unknown reference is rejected (got ${fakeClaim.res.status})`);

  const failedClaim = await jsonFetch("/api/payments/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "nc_failed" }),
  });
  assert(failedClaim.res.status === 402, `failed Paystack status is rejected (got ${failedClaim.res.status})`);

  const paidClaim = await fetch(`${APP}/api/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "nc_weekly_ok" }),
  });
  const paidBody = await paidClaim.json();
  const cookie = cookieFrom(paidClaim);
  assert(paidClaim.status === 200 && paidBody.paid === true, "verified weekly reference unlocks access");
  assert(Boolean(cookie), "verified payment sets the download cookie");

  const paidExport = await jsonFetch("/api/export", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ title: "Paid", content: "Paid download", format: "pdf" }),
  });
  assert(paidExport.res.status === 200 && paidExport.body.token, "paid POST /api/export returns a token");

  const paidFile = await fetch(`${APP}/api/export?token=${encodeURIComponent(paidExport.body.token)}`, {
    headers: { Cookie: cookie },
  });
  assert(paidFile.status === 200, `paid GET /api/export returns the file (got ${paidFile.status})`);
  const bytes = Buffer.from(await paidFile.arrayBuffer());
  assert(bytes.subarray(0, 4).toString() === "%PDF", "paid download is a PDF");

  const stolenToken = await jsonFetch(`/api/export?token=${encodeURIComponent(paidExport.body.token)}`);
  assert(stolenToken.res.status === 402, "download token without payment cookie is rejected");

  const emailClaim = await fetch(`${APP}/api/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "paid.weekly@example.com" }),
  });
  const emailBody = await emailClaim.json();
  assert(emailClaim.status === 200 && emailBody.paid === true, "paid email lookup unlocks access");

  const legacyClaim = await fetch(`${APP}/api/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "nc_weekly_legacy_ok" }),
  });
  const legacyBody = await legacyClaim.json();
  const legacyCookie = cookieFrom(legacyClaim);
  assert(legacyClaim.status === 200 && legacyBody.paid === true, "legacy ₦7,000 weekly payment still unlocks access");
  assert(legacyBody.plan === "weekly", "legacy ₦7,000 payment is treated as a weekly pass");
  assert(Boolean(legacyCookie), "legacy ₦7,000 weekly payment sets the download cookie");
  const legacyExpiryMs = Date.parse(legacyBody.expiresAt) - Date.now();
  assert(
    legacyExpiryMs > 6 * 24 * 60 * 60 * 1000 && legacyExpiryMs <= 7 * 24 * 60 * 60 * 1000 + 60_000,
    "legacy weekly access still lasts 7 days from payment"
  );

  const legacyExport = await jsonFetch("/api/export", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: legacyCookie },
    body: JSON.stringify({ title: "Legacy paid", content: "Legacy weekly download", format: "pdf" }),
  });
  assert(legacyExport.res.status === 200 && legacyExport.body.token, "legacy ₦7,000 weekly cookie can prepare a download");

  const legacyEmailClaim = await fetch(`${APP}/api/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "paid.legacy.weekly@example.com" }),
  });
  const legacyEmailBody = await legacyEmailClaim.json();
  assert(
    legacyEmailClaim.status === 200 && legacyEmailBody.paid === true,
    "legacy ₦7,000 weekly email lookup still unlocks access"
  );

  const expiredLegacyClaim = await jsonFetch("/api/payments/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: "nc_weekly_legacy_expired" }),
  });
  assert(
    expiredLegacyClaim.res.status === 402,
    `legacy ₦7,000 weekly payment older than 7 days is rejected (got ${expiredLegacyClaim.res.status})`
  );

  const paidDocx = await fetch(`${APP}/api/export-docx`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ title: "Paid Word", content: "Paid Word download" }),
  });
  const docxBytes = Buffer.from(await paidDocx.arrayBuffer());
  assert(paidDocx.status === 200, `paid POST /api/export-docx returns 200 (got ${paidDocx.status})`);
  assert(
    (paidDocx.headers.get("content-type") || "").includes("wordprocessingml.document"),
    "paid Word export uses the .docx content type"
  );
  assert(docxBytes.subarray(0, 2).toString() === "PK", "paid Word export is a real .docx zip, not a PDF or JSON error");
  assert(!docxBytes.subarray(0, 4).toString().startsWith("%PDF"), "paid Word export is not a PDF");

  mock.close();
  console.log("\nAll payment-gate checks passed.");
}

main().catch((err) => {
  console.error("FAIL ", err.message || err);
  process.exit(1);
});
