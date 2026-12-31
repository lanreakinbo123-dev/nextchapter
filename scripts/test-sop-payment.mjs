#!/usr/bin/env node
/**
 * Student Visa SoP payment-gate checks with a mocked Paystack API.
 * Entitlement is decided by service_code sop_student_visa_week, not by amount.
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_PORT = Number(process.env.APP_PORT || 3080);
const MOCK_PORT = Number(process.env.MOCK_PAYSTACK_PORT || 4018);
const APP = `http://127.0.0.1:${APP_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";
const SECRET = "sk_test_local_mock_only";
const LOGIN_EMAIL = `sop.${Date.now()}@example.com`;
const LOGIN_PASSWORD = "sop-pass-1";

const initialized = new Map();
const verified = new Map();

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`PASS  ${message}`);
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function startMockPaystack() {
  const server = createServer(async (req, res) => {
    if (req.headers.authorization !== `Bearer ${SECRET}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: false }));
      return;
    }
    const url = new URL(req.url || "/", `http://127.0.0.1:${MOCK_PORT}`);
    if (req.method === "POST" && url.pathname === "/transaction/initialize") {
      const body = JSON.parse(await readBody(req));
      initialized.set(body.reference, body);
      verified.set(body.reference, {
        status: "success",
        reference: body.reference,
        amount: body.amount,
        requested_amount: body.amount,
        currency: "NGN",
        paid_at: new Date().toISOString(),
        customer: { email: body.email },
        metadata: body.metadata,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: true, data: { authorization_url: `https://checkout.paystack.com/${body.reference}`, access_code: "acc", reference: body.reference } }));
      return;
    }
    if (req.method === "GET" && url.pathname.startsWith("/transaction/verify/")) {
      const reference = decodeURIComponent(url.pathname.split("/").pop() || "");
      const tx = verified.get(reference);
      res.writeHead(tx ? 200 : 404, { "Content-Type": "application/json" });
      res.end(JSON.stringify(tx ? { status: true, data: tx } : { status: false }));
      return;
    }
    res.writeHead(404).end();
  });
  return new Promise((resolve) => server.listen(MOCK_PORT, "127.0.0.1", () => resolve(server)));
}

function startApp(port = APP_PORT, extraEnv = {}) {
  return spawn("npx", ["next", "start", "-p", String(port)], {
    cwd: ROOT,
    detached: true,
    env: {
      ...process.env,
      DATABASE_URL,
      PAYSTACK_SECRET_KEY: SECRET,
      PAYSTACK_API_BASE: `http://127.0.0.1:${MOCK_PORT}`,
      PAYMENT_SESSION_SECRET: "nextchapter-sop-test",
      AI_TEST_DOUBLE: "1",
      ...extraEnv,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function waitForApp(base = APP) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await delay(250);
  }
  throw new Error("App did not become ready");
}

function cookieFrom(res, name) {
  const raw = res.headers.getSetCookie?.() || [];
  const match = raw.find((cookie) => cookie.startsWith(`${name}=`));
  return match ? match.split(";")[0] : "";
}

async function login() {
  await fetch(`${APP}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  const loginRes = await fetch(`${APP}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  return cookieFrom(loginRes, "nc_account");
}

const sopBody = {
  documentType: "statement_of_purpose",
  fullName: "Adaeze Nwosu",
  nationality: "Nigerian",
  destinationCountry: "UK",
  university: "University of Leeds",
  courseTitle: "MBA",
  startDateDuration: "September 2026, 1 Year",
  highestQualification: "BSc Nursing, University of Lagos, 2023",
  whyCourse: "I am changing from nursing to an MBA because I want to manage clinic operations.",
  whyUniCountry: "Leeds offers a one-year MBA.",
  whyNotHome: "The Leeds MBA includes a placement that the local option does not.",
  immediatePlan: "Return to Nigeria as a clinic operations manager.",
  fundingSource: "Parents/Family Sponsor",
};

async function main() {
  const mock = await startMockPaystack();
  const child = startApp();
  try {
    await waitForApp();
    const guest = await fetch(`${APP}/api/sop-student-visa/checkout`, { method: "POST" });
    const guestBody = await guest.json();
    assert(guest.status === 401 && guestBody.code === "login_required", "signed-out SoP checkout returns 401 login_required");

    const cookie = await login();
    const started = await fetch(`${APP}/api/sop-student-visa/checkout`, { method: "POST", headers: { Cookie: cookie } });
    const startedBody = await started.json();
    assert(started.ok && startedBody.authorizationUrl, "logged-in SoP checkout returns a Paystack URL");
    assert(startedBody.amountKobo === 1000000, "SoP checkout quotes 1000000 kobo");
    assert(startedBody.serviceCode === "sop_student_visa_week", "SoP checkout returns sop_student_visa_week");
    const paystackInit = initialized.get(startedBody.reference);
    assert(paystackInit?.amount === 1000000, "Paystack initialize receives exactly 1000000 kobo");
    assert(paystackInit?.currency === "NGN", "Paystack initialize uses NGN");
    assert(paystackInit?.metadata?.service_code === "sop_student_visa_week", "Paystack initialize sends the SoP service code");

    const unpaid = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(sopBody),
    });
    assert(unpaid.status === 402, "SoP generation stays locked before payment");

    const weekly = await fetch(`${APP}/api/payments/initialize`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ plan: "weekly", email: LOGIN_EMAIL }),
    });
    const weeklyBody = await weekly.json();
    if (weekly.ok && weeklyBody.reference) {
      await fetch(`${APP}/api/payments/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ reference: weeklyBody.reference }),
      });
    }
    const afterWeekly = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(sopBody),
    });
    assert(afterWeekly.status === 402, "a Weekly Pass does not unlock the SoP generator");

    const verifiedRes = await fetch(`${APP}/api/sop-student-visa/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    const verifiedBody = await verifiedRes.json();
    assert(verifiedRes.ok && verifiedBody.active && verifiedBody.serviceCode === "sop_student_visa_week", "return verification starts the 7-day SoP pass");

    const replay = await fetch(`${APP}/api/sop-student-visa/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    const replayBody = await replay.json();
    assert(replay.ok && replayBody.alreadyPaid, "replaying the same SoP reference does not create a second pass");

    const cvVerify = await fetch(`${APP}/api/payments/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    assert(cvVerify.status === 409, "an SoP payment is not accepted as a weekly or monthly CV pass");

    const generated = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(sopBody),
    });
    const generatedBody = await generated.json();
    assert(generated.ok && generatedBody.content, "paid SoP pass can generate a statement");
    assert(!String(generatedBody.content).includes("["), "generated SoP has no placeholders");
    const generatedWords = String(generatedBody.content).trim().split(/\s+/).filter(Boolean).length;
    assert(generatedWords >= 700 && generatedWords <= 900, `paid SoP generation lands in 700-900 words after the length retry (got ${generatedWords})`);

    const unpaidExport = await fetch(`${APP}/api/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        format: "pdf",
        letterData: { fullName: "Adaeze Nwosu", address: "Lagos, Nigeria", phone: "+234 800 000 0001", email: "adaeze@example.com", title: "MBA, University of Leeds", documentType: "statement_of_purpose", content: generatedBody.content },
        template: "clean",
      }),
    });
    assert(unpaidExport.status === 402, "signed-out SoP download stays locked");

    const paidExport = await fetch(`${APP}/api/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        format: "pdf",
        letterData: { fullName: "Adaeze Nwosu", address: "Lagos, Nigeria", phone: "+234 800 000 0001", email: "adaeze@example.com", title: "MBA, University of Leeds", documentType: "statement_of_purpose", content: generatedBody.content },
        template: "impact",
      }),
    });
    const paidExportBody = await paidExport.json();
    assert(paidExport.ok && paidExportBody.token, "paid SoP pass can prepare a PDF download");

    const raw = JSON.stringify({ event: "charge.success", data: { reference: startedBody.reference } });
    const signature = createHmac("sha512", SECRET).update(raw).digest("hex");
    const webhook1 = await fetch(`${APP}/api/paystack/webhook`, { method: "POST", headers: { "x-paystack-signature": signature, "Content-Type": "application/json" }, body: raw });
    const webhook2 = await fetch(`${APP}/api/paystack/webhook`, { method: "POST", headers: { "x-paystack-signature": signature, "Content-Type": "application/json" }, body: raw });
    assert(webhook1.ok && webhook2.ok, "webhook accepts a signed SoP charge and a replay");

    const emailFallback = await fetch(`${APP}/api/sop-student-visa/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ email: LOGIN_EMAIL }),
    });
    assert(emailFallback.ok, "email fallback confirms the paid SoP pass");

    const failPort = APP_PORT + 1;
    const failApp = `http://127.0.0.1:${failPort}`;
    const failChild = startApp(failPort, { AI_TEST_DOUBLE: "0", OPENAI_API_KEY: "" });
    try {
      await waitForApp(failApp);
      const failed = await fetch(`${failApp}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify(sopBody),
      });
      const failedBody = await failed.json();
      assert(failed.status === 503, "failed SoP generation returns a retryable 503");
      assert(failedBody.code === "sop_generation_unavailable", "failed SoP generation uses the retryable error code");
      assert(
        failedBody.error === "We couldn't write your statement just now. Please try again in a minute. You haven't lost your answers or your access.",
        "failed SoP generation returns the retry message"
      );
      assert(!failedBody.content, "failed SoP generation does not return the raw-answer fallback");
      const access = await fetch(`${failApp}/api/sop-student-visa/access`, { headers: { Cookie: cookie } });
      const accessBody = await access.json();
      assert(accessBody.active === true, "failed SoP generation does not consume the paid pass");
    } finally {
      try {
        process.kill(-failChild.pid, "SIGTERM");
      } catch {
        failChild.kill("SIGTERM");
      }
    }

    console.log("All Student Visa SoP payment checks passed.");
  } finally {
    mock.close();
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
