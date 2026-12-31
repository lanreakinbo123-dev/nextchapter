#!/usr/bin/env node
/**
 * Supporting Statement removal checks.
 * The public page and API routes must 404. Past payment classification stays in the unit tests.
 */
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_PORT = Number(process.env.APP_PORT || 3060);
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
    env: { ...process.env, DATABASE_URL, PAYMENT_SESSION_SECRET: "nextchapter-phase3-test", AI_TEST_DOUBLE: "1" },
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
    const page = await fetch(`${APP}/supporting-statement-generator`);
    assert(page.status === 404, "supporting statement page returns 404");
    for (const route of ["checkout", "verify", "generate", "export", "statements"]) {
      const res = await fetch(`${APP}/api/supporting-statement/${route}`, { method: route === "statements" ? "GET" : "POST" });
      assert(res.status === 404, `supporting statement ${route} API returns 404`);
    }
    const home = await (await fetch(`${APP}/`)).text();
    assert(!home.includes("Supporting Statement"), "homepage does not mention Supporting Statement");
    const pricing = await (await fetch(`${APP}/pricing`)).text();
    assert(!pricing.includes("Supporting Statement"), "pricing page does not mention Supporting Statement");
    const sitemap = await (await fetch(`${APP}/sitemap.xml`)).text();
    assert(!sitemap.includes("supporting-statement"), "sitemap omits the supporting statement generator");
    const matcher = await fetch(`${APP}/job-description-cv-matcher`);
    assert(matcher.status === 404, "matcher page stays removed");
    console.log("All Phase 3 removal checks passed.");
  } finally {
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
