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
      "/supporting-statement-generator",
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
