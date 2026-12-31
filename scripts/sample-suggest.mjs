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

function collectStrings(data) {
  return [
    ...(data.items || []),
    ...(data.openings || []),
    ...(data.strengths || []),
    ...(data.motivation || []),
    ...(data.goals || []),
    ...(data.experience || []),
  ];
}

function reportQuality(body, data) {
  const strings = collectStrings(data);
  const issues = [];
  if (strings.some((item) => String(item).includes("[") || String(item).includes("]"))) {
    issues.push("contains square brackets");
  }
  if (body.type === "summary" && (data.items || []).some((item) => (String(item).match(/[.!?]/g) || []).length < 2)) {
    issues.push("a summary has fewer than 2 sentences");
  }
  if (body.type === "cover_points") {
    if ((data.strengths || []).some((item) => !/^I\b/.test(String(item)) || !/[.!?]$/.test(String(item).trim()))) {
      issues.push("a strength is not a first-person sentence");
    }
    const openings = (data.openings || []).join(" ");
    if (body.targetCompany && !openings.toLowerCase().includes(String(body.targetCompany).toLowerCase())) {
      issues.push("openings do not name the company");
    }
  }
  if (body.type === "statement_points") {
    const combined = strings.join(" ");
    if (body.university && !combined.toLowerCase().includes(String(body.university).toLowerCase())) {
      issues.push("statement points do not name the university");
    }
    if ((data.goals || []).some((item) => /set a goal/i.test(String(item)))) {
      issues.push("a goal is written as a past instruction");
    }
    if (strings.some((item) => !/[.!?]$/.test(String(item).trim()) || String(item).split(/\s+/).length < 8)) {
      issues.push("a statement point is a fragment");
    }
  }
  if (issues.length) {
    console.log(`QUALITY  ${issues.join("; ")}`);
    process.exitCode = 1;
  } else {
    console.log("QUALITY  ready to use");
  }
}

async function suggest(label, body) {
  const res = await fetch(`${APP}/api/suggest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, fresh: true }),
  });
  const data = await res.json();
  console.log(`\n=== ${label} (${res.status}, source=${data.source || "none"}) ===`);
  console.log(JSON.stringify(data, null, 2));
  if (!res.ok) {
    process.exitCode = 1;
    return;
  }
  reportQuality(body, data);
}

const detailedHistory = [
  "Data Analyst, Sample Civic Hub. Prepared weekly Excel reports, cleaned survey exports, and briefed managers on service trends.",
  "Reporting Assistant, Northside Trust. Maintained a monthly tracker, checked figures against source files, and drafted short updates.",
].join("\n");

for (const jobTitle of ["Data Analyst", "Operations manager"]) {
  for (const type of ["bullets", "skills", "summary"]) {
    await suggest(`${jobTitle} / ${type}`, { type, jobTitle, experienceLevel: "mid" });
  }
}

await suggest("Data Analyst / skills with work history", {
  type: "skills",
  jobTitle: "Data Analyst",
  experienceLevel: "mid",
  workHistory: detailedHistory,
});
await suggest("Data Analyst / summary with work history", {
  type: "summary",
  jobTitle: "Data Analyst",
  experienceLevel: "mid",
  workHistory: detailedHistory,
});
await suggest("Cover letter / Graduate Analyst at Sample Bank", {
  type: "cover_points",
  targetRole: "Graduate Analyst",
  targetCompany: "Sample Bank",
  background: "I have prepared weekly reports and explained figures to non-technical colleagues.",
});
await suggest("Statement / MSc Global Health at University of Leeds", {
  type: "statement_points",
  programme: "MSc Global Health",
  university: "University of Leeds",
  background: "I studied biomedical science and completed a placement supporting community health outreach.",
});
