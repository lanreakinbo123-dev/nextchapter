#!/usr/bin/env node
/**
 * Phase 3 supporting-statement checks with a mocked Paystack API.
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
const APP_PORT = Number(process.env.APP_PORT || 3060);
const FLAG_OFF_PORT = Number(process.env.APP_FLAG_OFF_PORT || 3061);
const MOCK_PORT = Number(process.env.MOCK_PAYSTACK_PORT || 4013);
const APP = `http://127.0.0.1:${APP_PORT}`;
const APP_OFF = `http://127.0.0.1:${FLAG_OFF_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";
const SECRET = "sk_test_local_mock_only";
const LOGIN_EMAIL = `support.${Date.now()}@example.com`;
const LOGIN_PASSWORD = "support-pass-1";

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
        status: "success",
        reference: parsed.reference,
        amount: parsed.amount,
        requested_amount: parsed.amount,
        currency: parsed.currency,
        paid_at: new Date().toISOString(),
        customer: { id: 41, email: parsed.email },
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
      PAYMENT_SESSION_SECRET: "nextchapter-phase3-test",
      AI_TEST_DOUBLE: "1",
      FEATURE_FREEAI: "false",
      FEATURE_JD_MATCHER: "true",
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
    throw new Error(body.error || `Could not register supporting-statement user (${register.status})`);
  }
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  const cookie = cookieFrom(loginRes, "nc_account");
  if (!loginRes.ok || !cookie) throw new Error("Could not log in before supporting-statement checkout");
  return cookie;
}

function samplePdf() {
  const pdf = new jsPDF();
  pdf.text("Amaka Okonkwo\namaka.sample@example.com\nPROFILE\nSample analyst\nEXPERIENCE\nNYSC Excel SQL reports\nEDUCATION\nB.Sc. Economics 2023\nSKILLS\nExcel SQL communication analysis", 10, 20);
  return Buffer.from(pdf.output("arraybuffer"));
}

function stop(proc) {
  try {
    process.kill(-proc.pid, "SIGTERM");
  } catch {
    proc.kill("SIGTERM");
  }
}

async function main() {
  const mock = await startMockPaystack();
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  await pool.query(`
    INSERT INTO service_settings (key, value) VALUES
      ('feature_supporting_statement', '1'),
      ('feature_jd_matcher', '1'),
      ('ats_rate_limit', '8'),
      ('interview_rate_limit', '8')
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
  `).catch(() => undefined);
  await pool.query(`DELETE FROM usage_limits`).catch(() => undefined);

  const child = startApp(APP_PORT);
  const offChild = startApp(FLAG_OFF_PORT, { FEATURE_SUPPORTING_STATEMENT: "false" });
  try {
    await waitForApp(APP);
    await waitForApp(APP_OFF);

    const page = await fetch(`${APP}/supporting-statement-generator`);
    const html = await page.text();
    assert(page.ok && html.includes("Supporting Statement Generator"), "supporting statement page has its own H1");
    assert(html.includes("₦10,000"), "supporting statement page shows the ₦10,000 price");
    assert(html.includes("7-day") || html.includes("seven days"), "supporting statement page states the 7-day pass");

    const offPage = await fetch(`${APP_OFF}/supporting-statement-generator`);
    const offHtml = await offPage.text();
    assert(offPage.ok && offHtml.includes("not available yet"), "FEATURE_SUPPORTING_STATEMENT=false hides the paid service");

    const guest = await fetch(`${APP}/api/supporting-statement/checkout`, { method: "POST" });
    assert(guest.status === 401, "signed-out visitors cannot start supporting-statement checkout");

    const cookie = await login(APP);
    const started = await fetch(`${APP}/api/supporting-statement/checkout`, {
      method: "POST",
      headers: { Cookie: cookie },
    });
    const startedBody = await started.json();
    assert(started.ok && startedBody.authorizationUrl, "logged-in supporting-statement checkout returns a Paystack URL");
    assert(startedBody.amountKobo === 1000000, "supporting-statement checkout quotes 1000000 kobo");
    assert(startedBody.serviceCode === "supporting_statement_week", "checkout returns the supporting-statement service code");
    const paystackInit = initialized.get(startedBody.reference);
    assert(paystackInit?.amount === 1000000, "Paystack initialize receives exactly 1000000 kobo");
    assert(paystackInit?.currency === "NGN", "Paystack initialize uses NGN");
    assert(paystackInit?.metadata?.service_code === "supporting_statement_week", "Paystack initialize sends the supporting-statement service code");

    const unpaidGenerate = await fetch(`${APP}/api/supporting-statement/generate`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: (() => {
        const form = new FormData();
        form.set("fullName", "Amaka Okonkwo");
        form.set("jobTitle", "Programme Officer");
        form.set("jobDescription", "Support community programmes, prepare reports, and coordinate stakeholders.");
        form.set("experience", "NYSC programme assistant preparing weekly Excel reports.");
        return form;
      })(),
    });
    assert(unpaidGenerate.status === 402, "generation stays locked before payment verification");

    const verifiedRes = await fetch(`${APP}/api/supporting-statement/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    const verifiedBody = await verifiedRes.json();
    assert(verifiedRes.ok && verifiedBody.paid && verifiedBody.active, "return verification starts the 7-day pass");
    const expiryMs = Date.parse(verifiedBody.expiresAt) - Date.parse(verifiedBody.paidAt);
    assert(expiryMs > 6.9 * 24 * 60 * 60 * 1000 && expiryMs <= 7 * 24 * 60 * 60 * 1000 + 2000, "pass expiry is 7 days from payment");

    const replay = await fetch(`${APP}/api/supporting-statement/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    const replayBody = await replay.json();
    assert(replay.ok && replayBody.alreadyPaid === true, "replaying the same reference does not create a second pass");

    const passVerify = await fetch(`${APP}/api/payments/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: startedBody.reference }),
    });
    assert(passVerify.status === 409, "supporting-statement payment is not accepted as a weekly/monthly CV pass");
    assert(!cookieFrom(passVerify, "nc_download_access"), "supporting-statement payment does not set the CV download cookie");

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
    assert(webhook1.ok && webhook2.ok, "webhook accepts a signed supporting-statement charge and a replay");

    const generated = await fetch(`${APP}/api/supporting-statement/generate`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: (() => {
        const form = new FormData();
        form.set("fullName", "Amaka Okonkwo");
        form.set("jobTitle", "Programme Officer");
        form.set("organisation", "Sample Agency");
        form.set("jobDescription", "Support community programmes, prepare reports, and coordinate stakeholders.");
        form.set("personSpecification", "Essential: report writing. Desirable: stakeholder coordination.");
        form.set("experience", "NYSC programme assistant preparing weekly Excel reports.");
        form.set("qualifications", "B.Sc. Economics");
        return form;
      })(),
    });
    const generatedBody = await generated.json();
    assert(generated.ok && generatedBody.statement?.content, "paid pass can generate a supporting statement");
    assert(String(generatedBody.statement.content).includes("[Add evidence of"), "missing evidence is marked with a placeholder");

    const pdf = await fetch(`${APP}/api/supporting-statement/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ id: generatedBody.statement.id, format: "pdf", template: "clean" }),
    });
    const pdfBytes = Buffer.from(await pdf.arrayBuffer());
    assert(pdf.ok && pdfBytes.subarray(0, 4).toString() === "%PDF", "active pass downloads a PDF");

    const docx = await fetch(`${APP}/api/supporting-statement/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ id: generatedBody.statement.id, format: "docx", template: "clean" }),
    });
    const docxBytes = Buffer.from(await docx.arrayBuffer());
    assert(docx.ok && docxBytes.subarray(0, 2).toString() === "PK", "active pass downloads a Word file");

    const weekly = await fetch(`${APP}/api/payments/initialize`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ plan: "weekly", email: LOGIN_EMAIL, format: "pdf", documentType: "cv", payload: { format: "pdf" } }),
    });
    const weeklyBody = await weekly.json();
    assert(weekly.ok && weeklyBody.amountKobo === 500000, "existing weekly checkout still charges 500000 kobo");
    const weeklyPaid = await fetch(`${APP}/api/payments/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: weeklyBody.reference }),
    });
    const weeklyCookie = cookieFrom(weeklyPaid, "nc_download_access");
    assert(weeklyPaid.ok && weeklyCookie, "weekly CV pass still unlocks CV downloads");

    await pool.query(
      `UPDATE service_orders SET paid_at = NOW() - INTERVAL '8 days' WHERE reference = $1`,
      [startedBody.reference]
    );
    const expiredDownload = await fetch(`${APP}/api/supporting-statement/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `${cookie}; ${weeklyCookie}` },
      body: JSON.stringify({ id: generatedBody.statement.id, format: "pdf", template: "clean" }),
    });
    assert(expiredDownload.status === 402, "expired supporting-statement pass locks downloads even if a CV pass is active");

    const stillListed = await fetch(`${APP}/api/supporting-statement/statements?id=${generatedBody.statement.id}`, {
      headers: { Cookie: cookie },
    });
    const listedBody = await stillListed.json();
    assert(stillListed.ok && listedBody.statement?.content, "expired pass can still open a saved supporting statement");

    const dashboard = await fetch(`${APP}/api/supporting-statement/statements`, { headers: { Cookie: cookie } });
    const dashboardBody = await dashboard.json();
    assert(dashboard.ok && dashboardBody.orders?.some((order) => order.reference === startedBody.reference), "dashboard lists the supporting-statement purchase");
    assert(dashboardBody.access?.expiresAt, "dashboard shows the 7-day access window");

    const matcherPage = await fetch(`${APP}/job-description-cv-matcher`);
    assert(matcherPage.ok, "matcher page still loads");
    const matcherCheckout = await fetch(`${APP}/api/jd-matcher/checkout`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: (() => {
        const form = new FormData();
        form.set("file", new Blob([samplePdf()], { type: "application/pdf" }), "sample-cv.pdf");
        form.set("jobDescription", "Graduate Analyst role requiring Excel, SQL, communication, analysis, and weekly reporting.");
        return form;
      })(),
    });
    const matcherBody = await matcherCheckout.json();
    assert(matcherCheckout.ok && matcherBody.amountKobo === 200000, "matcher checkout still charges 200000 kobo");

    for (const documentType of ["cv", "cover_letter", "personal_statement", "statement_of_purpose"]) {
      const generate = await fetch(`${APP}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType,
          fullName: "Amaka Okonkwo",
          targetRole: "Graduate Analyst",
          programOrDegree: "MSc Global Health",
          university: "University of Leeds",
        }),
      });
      const body = await generate.json();
      assert(generate.ok && body.content, `${documentType} generation still works`);
    }

    const ats = await fetch(`${APP}/api/ats-check`, {
      method: "POST",
      body: (() => {
        const form = new FormData();
        form.set("file", new Blob([samplePdf()], { type: "application/pdf" }), "sample-cv.pdf");
        return form;
      })(),
    });
    assert(ats.ok, "free ATS checker still works");

    const interview = await fetch(`${APP}/api/interview-prep`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobTitle: "Graduate Analyst" }),
    });
    assert(interview.ok, "free interview preparation still works");

    console.log("\nAll Phase 3 integration checks passed.");
  } finally {
    stop(child);
    stop(offChild);
    mock.close();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("FAIL ", err.message || err);
  process.exit(1);
});
