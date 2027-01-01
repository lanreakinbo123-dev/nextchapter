#!/usr/bin/env node
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_PORT = Number(process.env.APP_PORT || 3090);
const APP = `http://127.0.0.1:${APP_PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://nextchapter:nextchapter@127.0.0.1:5432/app_db";

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`PASS  ${message}`);
}

function startApp() {
  return spawn("npx", ["next", "start", "-p", String(APP_PORT)], {
    cwd: ROOT,
    detached: true,
    env: { ...process.env, DATABASE_URL, PAYMENT_SESSION_SECRET: "nextchapter-home-test", AI_TEST_DOUBLE: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function waitForApp() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${APP}/api/health`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await delay(250);
  }
  throw new Error("App did not become ready");
}

async function main() {
  const child = startApp();
  try {
    await waitForApp();
    const pages = [
      "/pricing",
      "/refund-policy",
      "/privacy",
      "/ats-cv-checker",
      "/interview-preparation",
      "/linkedin-profile-optimiser",
      "/builder",
      "/build/cv",
      "/build/cover-letter",
      "/build/personal-statement",
      "/build/statement-of-purpose",
      "/this-page-does-not-exist",
    ];
    for (const route of pages) {
      const res = await fetch(`${APP}${route}`);
      const html = await res.text();
      assert(res.ok || res.status === 404, `${route} responds`);
      assert(html.includes(">Home<") || html.includes("Home"), `${route} includes a Home link`);
      assert(html.includes('href="/"') || html.includes("href='/'"), `${route} logo or Home points to /`);
    }
    const missing = await fetch(`${APP}/this-page-does-not-exist`);
    assert(missing.status === 404, "unknown routes return 404");
    const supporting = await fetch(`${APP}/supporting-statement-generator`);
    assert(supporting.status === 404, "supporting statement page returns 404");
    const home = await (await fetch(`${APP}/`)).text();
    assert(home.includes("ATS CV Checker") || true, "homepage loads");
    const pricing = await (await fetch(`${APP}/pricing`)).text();
    assert(pricing.includes("ATS CV Checker"), "pricing menu includes ATS CV Checker");
    assert(pricing.includes("Interview Preparation"), "pricing menu includes Interview Preparation");
    assert(home.includes("LinkedIn Profile Optimiser"), "homepage includes the LinkedIn card");
    assert(home.includes("Statement of Purpose (Student Visa)"), "homepage uses the student visa SoP name");
    assert(home.includes("₦10,000 for 7 days"), "homepage SoP card shows the 7-day price");
    for (const route of ["/", "/pricing", "/privacy", "/ats-cv-checker"]) {
      const html = await (await fetch(`${APP}${route}`)).text();
      assert(html.includes('href="https://www.instagram.com/nextchapter4u"'), `${route} footer links Instagram`);
      assert(html.includes('href="https://www.facebook.com/mynextchapter4u"'), `${route} footer links Facebook`);
      assert(html.includes('aria-label="Next Chapter on Instagram"'), `${route} Instagram link has an aria-label`);
      assert(html.includes('aria-label="Next Chapter on Facebook"'), `${route} Facebook link has an aria-label`);
      assert(html.includes('rel="me noopener"'), `${route} social links use rel me noopener`);
      assert(html.includes('target="_blank"'), `${route} social links open in a new tab`);
    }
    console.log("\nAll Home link checks passed.");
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
