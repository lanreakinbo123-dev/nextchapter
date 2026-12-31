#!/usr/bin/env node
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_PORT = Number(process.env.APP_PORT || 3080);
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
    env: {
      ...process.env,
      DATABASE_URL,
      PAYMENT_SESSION_SECRET: "nextchapter-suggest-test",
      AI_TEST_DOUBLE: "1",
    },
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
    const bullets = await fetch(`${APP}/api/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "bullets", jobTitle: "Data Analyst", employer: "Sample Civic Hub" }),
    });
    const bulletsBody = await bullets.json();
    assert(bullets.ok && bulletsBody.source === "ai" && Array.isArray(bulletsBody.items) && bulletsBody.items.length >= 6, "guest bullet suggestions return JSON items");
    assert(bulletsBody.items.every((item) => !/details supplied|invent achievements|duties for Data Analyst/i.test(item)), "bullet suggestions do not leak internal instructions");
    assert(bulletsBody.items.every((item) => !String(item).includes("[") && !String(item).includes("]")), "bullet suggestions contain no square brackets");
    assert(bulletsBody.items.some((item) => /report|Excel|dataset/i.test(item)), "data analyst bullets are role-specific");

    const skills = await fetch(`${APP}/api/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "skills", jobTitle: "Data Analyst", workHistory: "Prepared weekly reports" }),
    });
    const skillsBody = await skills.json();
    assert(skills.ok && skillsBody.source === "ai" && skillsBody.items?.length >= 12, "skill suggestions return at least 12 items");
    assert(skillsBody.items.every((item) => !String(item).includes("[") && !String(item).includes("]")), "skill suggestions contain no square brackets");

    const summary = await fetch(`${APP}/api/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "summary", jobTitle: "Data Analyst" }),
    });
    const summaryBody = await summary.json();
    assert(summary.ok && summaryBody.source === "ai" && summaryBody.items?.length >= 3, "summary suggestions return 3 or 4 options");
    assert(summaryBody.items.every((item) => !/details supplied|invent achievements|experience in Data Analyst/i.test(item)), "summaries use natural CV language");
    assert(summaryBody.items.every((item) => !String(item).includes("[") && !String(item).includes("]")), "summaries contain no square brackets");
    assert(summaryBody.items.every((item) => (String(item).match(/[.!?]/g) || []).length >= 2), "summaries are at least two sentences");
    assert(/data analyst/i.test(summaryBody.items[0]), "data analyst summary starts with the role");

    const cover = await fetch(`${APP}/api/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "cover_points", targetRole: "Graduate Analyst", targetCompany: "Sample Bank" }),
    });
    const coverBody = await cover.json();
    assert(cover.ok && coverBody.source === "ai" && coverBody.openings?.length >= 3 && coverBody.strengths?.length >= 3, "cover letter suggestions return openings and strengths");
    assert([...coverBody.openings, ...coverBody.strengths].every((item) => !String(item).includes("[") && !String(item).includes("]")), "cover letter suggestions contain no square brackets");
    assert(coverBody.openings.join(" ").includes("Sample Bank"), "cover letter openings name the company");
    assert(coverBody.strengths.every((item) => /^I\b/.test(item) && /[.!?]$/.test(item.trim())), "cover letter strengths are first-person sentences");

    const statement = await fetch(`${APP}/api/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "statement_points", programme: "MSc Global Health", university: "University of Leeds" }),
    });
    const statementBody = await statement.json();
    assert(statement.ok && statementBody.source === "ai" && statementBody.motivation?.length >= 3 && statementBody.goals?.length >= 3, "statement suggestions return motivation and goals");
    const statementItems = [...statementBody.motivation, ...statementBody.goals, ...(statementBody.experience || [])];
    assert(statementItems.every((item) => !String(item).includes("[") && !String(item).includes("]")), "statement suggestions contain no square brackets");
    assert(statementItems.join(" ").includes("University of Leeds"), "statement suggestions name the university");
    assert(statementItems.join(" ").includes("the University of Leeds"), "statement suggestions use natural university wording");
    assert(statementBody.goals.every((item) => /will|aim|hope/i.test(item) && !/set a goal/i.test(item)), "statement goals use future tense");
    assert(statementItems.every((item) => /[.!?]$/.test(String(item).trim()) && String(item).split(/\s+/).length >= 8), "statement points are full sentences");

    const bad = await fetch(`${APP}/api/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "unknown" }),
    });
    assert(bad.status === 400, "invalid suggestion type is rejected");

    const generate = await fetch(`${APP}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentType: "cv", fullName: "Amaka Okonkwo", targetRole: "Graduate Analyst" }),
    });
    const generateBody = await generate.json();
    assert(generate.ok && generateBody.content, "existing CV generator still works");

    console.log("\nAll suggest endpoint checks passed.");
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
