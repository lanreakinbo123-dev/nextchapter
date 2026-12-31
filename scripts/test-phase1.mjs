#!/usr/bin/env node
/**
 * Phase 1 integration checks for free tools, guest builder HTML, rate limits,
 * login-before-pay, and secret scanning.
 */
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { jsPDF } from "jspdf";
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_PORT = Number(process.env.APP_PORT || 3030);
const APP = `http://127.0.0.1:${APP_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`PASS  ${message}`);
}

function startApp() {
  const child = spawn("npx", ["next", "start", "-p", String(APP_PORT)], {
    cwd: ROOT,
    detached: true,
    env: {
      ...process.env,
      DATABASE_URL,
      PAYMENT_SESSION_SECRET: process.env.PAYMENT_SESSION_SECRET || "nextchapter-phase1-test",
      AI_TEST_DOUBLE: "1",
      ATS_RATE_LIMIT: "3",
      INTERVIEW_RATE_LIMIT: "3",
      FEATURE_FREEAI: "false",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => process.stdout.write(chunk));
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  return child;
}

async function waitForApp() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${APP}/api/health`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await delay(1000);
  }
  throw new Error(`App did not become ready at ${APP}`);
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

async function main() {
  const child = startApp();
  try {
    await waitForApp();
    const pool = new pg.Pool({ connectionString: DATABASE_URL });
    await pool.query(`
      INSERT INTO service_settings (key, value) VALUES ('ats_rate_limit', '3'), ('interview_rate_limit', '3')
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    `);
    await pool.query(`DELETE FROM usage_limits`);
    await pool.end();

    const home = await fetch(`${APP}/`);
    const homeHtml = await home.text();
    assert(home.ok, "homepage loads");
    assert(homeHtml.includes("Build your next chapter"), "homepage includes the new hero headline");
    assert(homeHtml.includes("Create my CV"), "homepage includes the primary CV CTA");
    assert(homeHtml.includes("Upload a CV"), "homepage includes the upload CV CTA");
    assert(!homeHtml.includes("Build your document"), "homepage no longer includes the CV form");
    assert(homeHtml.includes("Just three simple steps"), "homepage includes the three-step section");
    assert(homeHtml.includes("Free ATS CV Checker") || homeHtml.includes("ATS CV Checker"), "homepage includes ATS promo");
    assert(homeHtml.includes("interview-preparation") || homeHtml.includes("Interview preparation"), "homepage links interview preparation");
    assert(!homeHtml.includes("Career Tools"), "homepage does not add a Career Tools menu");
    assert(homeHtml.includes("24-hour money-back guarantee") || homeHtml.includes("24-hour"), "homepage mentions the 24-hour guarantee");
    assert(!homeHtml.includes("First 48 Hours"), "homepage no longer says First 48 Hours");
    assert(homeHtml.includes("Statement of Purpose"), "homepage includes Statement of Purpose");
    const builderPage = await fetch(`${APP}/builder`);
    const builderHtml = await builderPage.text();
    assert(builderPage.ok && builderHtml.includes("What would you like to create?"), "builder index loads");
    const cvBuilder = await fetch(`${APP}/build/cv`);
    assert(cvBuilder.ok, "CV builder route loads");
    assert(!homeHtml.includes("Simple pricing"), "homepage no longer includes the Simple pricing section");
    assert(homeHtml.includes("/pricing"), "homepage links pricing to /pricing");
    assert(!homeHtml.includes("job-description-cv-matcher") && !homeHtml.includes("CV Matcher"), "homepage and footer do not mention the matcher");
    const matcherPage = await fetch(`${APP}/job-description-cv-matcher`);
    assert(matcherPage.status === 404, "matcher page is removed from the site");
    const matcherApi = await fetch(`${APP}/api/jd-matcher/checkout`, { method: "POST" });
    assert(matcherApi.status === 404, "matcher checkout API is removed");
    assert(homeHtml.includes('aria-roledescription="carousel"'), "homepage template previews are a carousel");
    const pricingPage = await fetch(`${APP}/pricing`);
    const pricingHtml = await pricingPage.text();
    assert(pricingPage.ok, "pricing page loads");
    assert(pricingHtml.includes("Simple pricing"), "pricing page still shows the existing pricing section");
    assert(pricingHtml.includes("Log in"), "pricing page includes the header login");

    const atsPage = await fetch(`${APP}/ats-cv-checker`);
    const atsHtml = await atsPage.text();
    assert(atsPage.ok, "ATS checker page loads");
    assert(atsHtml.includes("Free ATS CV Checker"), "ATS page has its own H1");

    const interviewPage = await fetch(`${APP}/interview-preparation`);
    assert(interviewPage.ok, "interview preparation page loads");

    const pdf = new jsPDF();
    pdf.text("Amaka Okonkwo\namaka.sample@example.com\nPROFILE\nSample analyst\nEXPERIENCE\nNYSC 2023\nEDUCATION\nB.Sc. 2023\nSKILLS\nExcel SQL", 10, 20);
    const pdfBytes = Buffer.from(pdf.output("arraybuffer"));
    const form = new FormData();
    form.set("file", new Blob([pdfBytes], { type: "application/pdf" }), "sample-cv.pdf");
    const ats = await fetch(`${APP}/api/ats-check`, { method: "POST", body: form });
    const atsBody = await ats.json();
    assert(ats.ok && typeof atsBody.score === "number", "ATS checker returns a score without login or payment");
    assert(atsBody.promoMessage === "Your CV has room for improvement. Let Next Chapter help you create a more professional, ATS-friendly CV that presents your experience and qualifications effectively.", "ATS result includes the required promo message");
    assert(Array.isArray(atsBody.recommendations) && atsBody.recommendations.length > 0, "ATS checker returns recommendations");
    assert(atsBody.aiEnriched === true, "ATS checker marks a successful AI review");
    assert(Array.isArray(atsBody.aiRecommendations) && atsBody.aiRecommendations.some((item) => String(item).includes("skills section")), "ATS checker returns AI-generated recommendations");
    assert(!JSON.stringify(atsBody).toLowerCase().includes("paystack"), "ATS checker does not create a Paystack call");

    const badForm = new FormData();
    badForm.set("file", new Blob(["not a cv"], { type: "text/plain" }), "notes.txt");
    const bad = await fetch(`${APP}/api/ats-check`, { method: "POST", body: badForm });
    assert(bad.status === 400, "ATS checker rejects unsupported files");

    const interview = await fetch(`${APP}/api/interview-prep`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobTitle: "Graduate Analyst" }),
    });
    const interviewBody = await interview.json();
    assert(interview.ok && interviewBody.pack?.commonQuestions?.length >= 4, "interview prep works from job title alone");
    assert(interviewBody.pack.behaviouralQuestions?.[0]?.starExample?.situation, "interview pack includes STAR examples");

    const missingTitle = await fetch(`${APP}/api/interview-prep`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company: "Sample Ltd" }),
    });
    assert(missingTitle.status === 400, "interview prep requires a job title");

    const exported = await fetch(`${APP}/api/interview-prep/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pack: interviewBody.pack, format: "pdf" }),
    });
    const exportBytes = Buffer.from(await exported.arrayBuffer());
    assert(exported.ok && exportBytes.subarray(0, 4).toString() === "%PDF", "interview pack downloads as PDF without payment");

    let limited = false;
    for (let i = 0; i < 5; i++) {
      const again = await fetch(`${APP}/api/interview-prep`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
        body: JSON.stringify({ jobTitle: "Graduate Analyst" }),
      });
      if (again.status === 429) limited = true;
    }
    assert(limited, "interview prep rate limit triggers");

    const guestPay = await fetch(`${APP}/api/payments/initialize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: "weekly", email: "guest@example.com" }),
    });
    assert(guestPay.status === 401, "signed-out visitors cannot start checkout");

    const generate = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentType: "cv",
        fullName: "Amaka Okonkwo",
        targetRole: "Graduate Analyst",
      }),
    });
    const generateBody = await generate.json();
    assert(generate.ok && generateBody.content, "existing CV generation still returns content");

    for (const documentType of ["cover_letter", "personal_statement"]) {
      const letter = await fetch(`${APP}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType,
          fullName: "Amaka Okonkwo",
          targetRole: "Graduate Analyst",
          university: "Sample University",
          programOrDegree: "MSc Data Systems",
        }),
      });
      const letterBody = await letter.json();
      assert(letter.ok && letterBody.content, `${documentType} generation still returns content`);
    }

    const sopGenerate = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentType: "statement_of_purpose", fullName: "Amaka Okonkwo" }),
    });
    assert(sopGenerate.status === 400 || sopGenerate.status === 401 || sopGenerate.status === 402, "unpaid student visa SoP generation is blocked");

    const staticDir = path.join(ROOT, ".next", "static");
    const files = await walk(staticDir);
    const secretNeedles = ["OPENAI_API_KEY", "PAYSTACK_SECRET", "FREEAI_API_KEY", "sk_live", "sk_test_"];
    for (const file of files) {
      if (!file.endsWith(".js")) continue;
      const text = await readFile(file, "utf8");
      for (const needle of secretNeedles) {
        assert(!text.includes(needle), `client bundle ${path.basename(file)} does not contain ${needle}`);
      }
    }

    console.log("\nAll Phase 1 integration checks passed.");
  } finally {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
}

main().catch((err) => {
  console.error("FAIL ", err.message || err);
  process.exit(1);
});
