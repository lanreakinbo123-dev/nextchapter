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
    assert(page.status === 404, "matcher page is removed from the site");
    const checkout = await fetch(`${APP}/api/jd-matcher/checkout`, { method: "POST" });
    assert(checkout.status === 404, "matcher checkout API is removed");
    const home = await fetch(`${APP}/`);
    const homeHtml = await home.text();
    assert(!homeHtml.includes("job-description-cv-matcher") && !homeHtml.includes("CV Matcher"), "homepage does not mention the matcher");
    const cookie = await login(APP);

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
