#!/usr/bin/env node
/**
 * Phase 2 matcher checks with a mocked Paystack API.
 * Does not use a live Paystack key and does not claim test-mode proof.
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { jsPDF } from "jspdf";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_PORT = Number(process.env.APP_PORT || 3040);
const FLAG_OFF_PORT = Number(process.env.APP_FLAG_OFF_PORT || 3041);
const MOCK_PORT = Number(process.env.MOCK_PAYSTACK_PORT || 4012);
const APP = `http://127.0.0.1:${APP_PORT}`;
const APP_OFF = `http://127.0.0.1:${FLAG_OFF_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";
const SECRET = "sk_test_local_mock_only";
const LOGIN_EMAIL = `matcher.${Date.now()}@example.com`;
const LOGIN_PASSWORD = "matcher-pass-1";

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
      verified.set(parsed.reference, {
        status: String(parsed.email || "").includes("fail") ? "failed" : "success",
        reference: parsed.reference,
        amount: parsed.amount,
        requested_amount: parsed.amount,
        currency: parsed.currency,
        paid_at: new Date().toISOString(),
        customer: { id: 31, email: parsed.email },
        metadata: parsed.metadata,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        status: true,
        data: {
          authorization_url: `https://checkout.paystack.com/${parsed.reference}`,
          access_code: `acc_${parsed.reference}`,
          reference: parsed.reference,
        },
      }));
      return;
    }
    if (pathname.startsWith("/transaction/verify/")) {
      const reference = pathname.slice("/transaction/verify/".length);
      const tx = verified.get(reference);
      if (!tx) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: false, message: "Not found" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: true, data: tx }));
      return;
    }
    if (pathname === "/customer/paid.weekly@example.com") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        status: true,
        data: {
          id: 11,
          email: "paid.weekly@example.com",
          transactions: [{
            status: "success",
            reference: "nc_weekly_ok",
            amount: 500000,
            requested_amount: 500000,
            currency: "NGN",
            paid_at: new Date().toISOString(),
            customer: { email: "paid.weekly@example.com" },
          }],
          subscriptions: [],
        },
      }));
      return;
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: false, message: "Not found" }));
  });
  return new Promise((resolve) => server.listen(MOCK_PORT, "127.0.0.1", () => resolve(server)));
}

function startApp(port, extraEnv = {}) {
  const child = spawn("npx", ["next", "start", "-p", String(port)], {
    cwd: ROOT,
    detached: true,
    env: {
      ...process.env,
      DATABASE_URL,
      PAYSTACK_SECRET_KEY: SECRET,
      PAYSTACK_API_BASE: `http://127.0.0.1:${MOCK_PORT}`,
      PAYMENT_SESSION_SECRET: "nextchapter-phase2-test",
      AI_TEST_DOUBLE: "1",
      FEATURE_FREEAI: "false",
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

async function login(base) {
  const register = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  if (!register.ok && register.status !== 409) {
    const body = await register.json().catch(() => ({}));
    throw new Error(body.error || `Could not register matcher user (${register.status})`);
  }
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  const cookie = cookieFrom(loginRes, "nc_account");
  if (!loginRes.ok || !cookie) throw new Error("Could not log in before matcher checkout");
  return cookie;
}

function samplePdf() {
  const pdf = new jsPDF();
  pdf.text("Amaka Okonkwo\namaka.sample@example.com\nPROFILE\nSample analyst\nEXPERIENCE\nNYSC Excel SQL reports\nEDUCATION\nB.Sc. Economics 2023\nSKILLS\nExcel SQL communication analysis", 10, 20);
  return Buffer.from(pdf.output("arraybuffer"));
}

function matcherForm() {
  const form = new FormData();
  form.set("file", new Blob([samplePdf()], { type: "application/pdf" }), "sample-cv.pdf");
  form.set(
    "jobDescription",
    "Graduate Analyst role requiring Excel, SQL, communication, analysis, and weekly stakeholder reporting. B.Sc. degree preferred."
  );
  return form;
}

async function main() {
  const mock = await startMockPaystack();
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  await pool.query(`
    INSERT INTO service_settings (key, value) VALUES ('feature_jd_matcher', '1')
    ON CONFLICT (key) DO UPDATE SET value = '1'
  `).catch(() => undefined);
  await pool.end();

  const child = startApp(APP_PORT);
  const offChild = startApp(FLAG_OFF_PORT, { FEATURE_JD_MATCHER: "false" });
  try {
    await waitForApp(APP);
    await waitForApp(APP_OFF);

    const page = await fetch(`${APP}/job-description-cv-matcher`);
    const html = await page.text();
    assert(page.ok, "matcher page loads when the flag is on");
    assert(html.includes("Job Description CV Matcher"), "matcher page has its own H1");
    assert(html.includes("₦2,000"), "matcher page shows the ₦2,000 price");
    assert(html.includes("2 more times within 24 hours") || html.includes("regenerate up to 2"), "matcher page states the regeneration policy");

    const offPage = await fetch(`${APP_OFF}/job-description-cv-matcher`);
    const offHtml = await offPage.text();
    assert(offPage.ok && offHtml.includes("not available yet"), "FEATURE_JD_MATCHER=false hides the paid matcher");

    const guest = await fetch(`${APP}/api/jd-matcher/checkout`, { method: "POST", body: matcherForm() });
    assert(guest.status === 401, "signed-out visitors cannot start matcher checkout");

    const cookie = await login(APP);
    const started = await fetch(`${APP}/api/jd-matcher/checkout`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: matcherForm(),
    });
    const startedBody = await started.json();
    assert(started.ok && startedBody.authorizationUrl, "logged-in matcher checkout returns a Paystack URL");
    assert(startedBody.amountKobo === 200000, "matcher checkout quotes 200000 kobo");
    assert(startedBody.serviceCode === "jd_cv_matcher", "matcher checkout returns the service code");
    const paystackInit = initialized.get(startedBody.reference);
    assert(paystackInit?.amount === 200000, "Paystack initialize receives exactly 200000 kobo");
    assert(paystackInit?.currency === "NGN", "Paystack initialize uses NGN");
    assert(paystackInit?.metadata?.service_code === "jd_cv_matcher", "Paystack initialize sends the matcher service code");
    assert(String(startedBody.callbackUrl || "").includes("/job-description-cv-matcher"), "matcher callback returns to the matcher page");

    const beforePay = await fetch(`${APP}/api/jd-matcher/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference, format: "pdf" }),
    });
    assert(beforePay.status === 402, "report download stays locked before verification");

    const verifiedRes = await fetch(`${APP}/api/jd-matcher/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    const verifiedBody = await verifiedRes.json();
    assert(verifiedRes.ok && verifiedBody.paid && typeof verifiedBody.report?.score === "number", "return verification unlocks one analysis");
    assert(Array.isArray(verifiedBody.report.recommendations) && verifiedBody.report.recommendations.length > 0, "analysis returns CV recommendations");

    const replay = await fetch(`${APP}/api/jd-matcher/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    const replayBody = await replay.json();
    assert(replay.ok && replayBody.alreadyPaid === true, "replaying the same reference does not start a second grant path");

    const reportsAfterReplay = await fetch(`${APP}/api/jd-matcher/reports?reference=${encodeURIComponent(startedBody.reference)}`, {
      headers: { Cookie: cookie },
    });
    const reportsBody = await reportsAfterReplay.json();
    assert(reportsBody.order?.analysisCount === 1, "replaying verify does not consume an extra analysis");

    const passVerify = await fetch(`${APP}/api/payments/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    assert(passVerify.status === 409, "matcher payment is not accepted as a weekly/monthly pass");
    const passCookie = cookieFrom(passVerify, "nc_download_access");
    assert(!passCookie, "matcher payment does not set the document download cookie");

    const webhookPayload = JSON.stringify({ event: "charge.success", data: { reference: startedBody.reference } });
    const signature = createHmac("sha512", SECRET).update(webhookPayload).digest("hex");
    const webhook1 = await fetch(`${APP}/api/paystack/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-paystack-signature": signature },
      body: webhookPayload,
    });
    const webhook2 = await fetch(`${APP}/api/paystack/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-paystack-signature": signature },
      body: webhookPayload,
    });
    assert(webhook1.ok && webhook2.ok, "webhook accepts a signed matcher charge.success and a replay");
    const afterWebhook = await fetch(`${APP}/api/jd-matcher/reports?reference=${encodeURIComponent(startedBody.reference)}`, {
      headers: { Cookie: cookie },
    });
    const afterWebhookBody = await afterWebhook.json();
    assert(afterWebhookBody.order?.status === "paid" && afterWebhookBody.order?.analysisCount === 1, "webhook replay does not double-grant analysis");

    const regen1 = await fetch(`${APP}/api/jd-matcher/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference, regenerate: true }),
    });
    const regen2 = await fetch(`${APP}/api/jd-matcher/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference, regenerate: true }),
    });
    const regen3 = await fetch(`${APP}/api/jd-matcher/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference, regenerate: true }),
    });
    assert(regen1.ok && regen2.ok, "two regenerations are allowed within 24 hours");
    assert(regen3.status === 429, "a third regeneration is refused");

    const pdf = await fetch(`${APP}/api/jd-matcher/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference, format: "pdf" }),
    });
    const pdfBytes = Buffer.from(await pdf.arrayBuffer());
    assert(pdf.ok && pdfBytes.subarray(0, 4).toString() === "%PDF", "paid matcher report downloads as PDF");

    const docx = await fetch(`${APP}/api/jd-matcher/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference, format: "docx" }),
    });
    const docxBytes = Buffer.from(await docx.arrayBuffer());
    assert(docx.ok && docxBytes.subarray(0, 2).toString() === "PK", "paid matcher report downloads as Word");

    const dashboard = await fetch(`${APP}/api/jd-matcher/reports`, { headers: { Cookie: cookie } });
    const dashboardBody = await dashboard.json();
    assert(dashboard.ok && dashboardBody.orders?.some((order) => order.reference === startedBody.reference && order.status === "paid"), "dashboard lists the paid matcher purchase");
    assert(dashboardBody.reports?.some((report) => report.reference === startedBody.reference), "dashboard lists the matcher report");

    const generateCv = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentType: "cv", fullName: "Amaka Okonkwo", targetRole: "Graduate Analyst" }),
    });
    const generateCvBody = await generateCv.json();
    assert(generateCv.ok && generateCvBody.content, "existing CV generation still works");

    const generateLetter = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentType: "cover_letter", fullName: "Amaka Okonkwo", targetRole: "Graduate Analyst" }),
    });
    const generateLetterBody = await generateLetter.json();
    assert(generateLetter.ok && generateLetterBody.content, "existing cover letter generation still works");

    for (const documentType of ["personal_statement", "statement_of_purpose"]) {
      const generatePs = await fetch(`${APP}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType,
          fullName: "Amaka Okonkwo",
          programOrDegree: "MSc Global Health",
          university: "University of Leeds",
          experienceDetails: "NYSC programme assistant preparing Excel reports",
        }),
      });
      const generatePsBody = await generatePs.json();
      assert(generatePs.ok && generatePsBody.content, `${documentType} generation works without a job targetRole`);
    }

    const ats = await fetch(`${APP}/api/ats-check`, {
      method: "POST",
      body: (() => {
        const form = new FormData();
        form.set("file", new Blob([samplePdf()], { type: "application/pdf" }), "sample-cv.pdf");
        return form;
      })(),
    });
    const atsBody = await ats.json();
    assert(ats.ok && typeof atsBody.score === "number", "free ATS checker still works");

    const interview = await fetch(`${APP}/api/interview-prep`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobTitle: "Graduate Analyst" }),
    });
    const interviewBody = await interview.json();
    assert(interview.ok && interviewBody.pack?.commonQuestions?.length >= 4, "free interview preparation still works");

    const weekly = await fetch(`${APP}/api/payments/initialize`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ plan: "weekly", email: LOGIN_EMAIL, format: "pdf", documentType: "cv", payload: { format: "pdf" } }),
    });
    const weeklyBody = await weekly.json();
    assert(weekly.ok && weeklyBody.amountKobo === 500000, "existing weekly checkout still charges 500000 kobo");

    console.log("\nAll Phase 2 integration checks passed.");
  } finally {
    for (const proc of [child, offChild]) {
      try {
        process.kill(-proc.pid, "SIGTERM");
      } catch {
        proc.kill("SIGTERM");
      }
    }
    mock.close();
  }
}

main().catch((err) => {
  console.error("FAIL ", err.message || err);
  process.exit(1);
});
