#!/usr/bin/env node
/**
 * Print sample /api/suggest output for quality checks.
 *
 * Start the app without AI_TEST_DOUBLE, with a real OPENAI_API_KEY, then run:
 *   OPENAI_API_KEY=your_key APP_URL=http://127.0.0.1:3000 node scripts/sample-suggest.mjs
 */
const APP = process.env.APP_URL || "http://127.0.0.1:3000";

if (!process.env.OPENAI_API_KEY) {
  console.error("Set OPENAI_API_KEY before running this script.");
  process.exit(1);
}

async function suggest(body) {
  const res = await fetch(`${APP}/api/suggest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, fresh: true }),
  });
  const data = await res.json();
  console.log(`\n=== ${body.jobTitle} / ${body.type} (${res.status}, source=${data.source || "none"}) ===`);
  console.log(JSON.stringify(data, null, 2));
  if (!res.ok) process.exitCode = 1;
}

for (const jobTitle of ["Data Analyst", "Operations manager"]) {
  for (const type of ["bullets", "skills", "summary"]) {
    await suggest({ type, jobTitle, experienceLevel: "mid" });
  }
}
