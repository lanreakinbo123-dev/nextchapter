import assert from "node:assert/strict";
import { analyseJdMatch, hashMatchInput } from "../src/lib/jd-matcher";
import { buildCareerDocumentMessages } from "../src/lib/ai-generator";
import { jdMatcherEnvOverride, JD_MATCHER_SERVICE } from "../src/lib/config";
import {
  isJdMatcherAmount,
  isJdMatcherTransaction,
  planFromAmounts,
} from "../src/lib/payment";
import { validateJdMatchAiNotes } from "../src/lib/ai/validate";

function withEnv(name: string, value: string | undefined, fn: () => void) {
  const previous = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  try {
    fn();
  } finally {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  }
}

async function main() {
  assert.equal(JD_MATCHER_SERVICE.amountKobo, 200_000, "matcher price is exactly 200000 kobo");
  assert.equal(JD_MATCHER_SERVICE.amountNaira, 2_000, "matcher price is ₦2,000");
  assert.equal(JD_MATCHER_SERVICE.code, "jd_cv_matcher");

  assert.equal(planFromAmounts(200_000, 200_000), null, "₦2,000 is never a weekly or monthly pass");
  assert.equal(planFromAmounts(203_500, 200_000), null, "matcher amount plus fees is not a weekly pass");
  assert.equal(planFromAmounts(500_000, 500_000), "weekly", "₦5,000 remains a weekly pass");
  assert.equal(planFromAmounts(700_000, 700_000), "weekly", "legacy ₦7,000 remains a weekly pass");
  assert.equal(planFromAmounts(2_000_000, 2_000_000), "monthly", "₦20,000 remains a monthly pass");
  assert.equal(planFromAmounts(1_000_000, 1_000_000), null, "₦10,000 is never treated as a weekly CV pass");
  assert.equal(isJdMatcherAmount(200_000), true);
  assert.equal(isJdMatcherAmount(500_000), false);
  assert.equal(isJdMatcherTransaction({ amount: 200_000, requested_amount: 200_000 }), true);
  assert.equal(
    isJdMatcherTransaction({ amount: 500_000, requested_amount: 500_000, metadata: { service_code: "jd_cv_matcher" } }),
    true,
    "service code identifies a matcher payment even if amounts were misread"
  );
  assert.equal(isJdMatcherTransaction({ amount: 500_000, requested_amount: 500_000 }), false);

  withEnv("FEATURE_JD_MATCHER", undefined, () => {
    assert.equal(jdMatcherEnvOverride(), null, "unset FEATURE_JD_MATCHER leaves the default on");
  });
  withEnv("FEATURE_JD_MATCHER", "false", () => {
    assert.equal(jdMatcherEnvOverride(), false, "FEATURE_JD_MATCHER=false switches the matcher off");
  });
  withEnv("FEATURE_JD_MATCHER", "true", () => {
    assert.equal(jdMatcherEnvOverride(), true);
  });

  const cv = `Amaka Okonkwo
amaka.sample@example.com
PROFILE
Graduate analyst
WORK EXPERIENCE
NYSC Programme Assistant
Prepared weekly Excel reports and SQL extracts
EDUCATION
B.Sc. Economics, Sample State University, 2023
SKILLS
Excel, SQL, communication, analysis`;
  const jd = `Graduate Analyst
Required skills: Excel, SQL, stakeholder reporting, communication.
Qualification: B.Sc. degree.
Prepare weekly reports for management.`;
  const report = analyseJdMatch(cv, jd);
  assert.ok(report.score >= 0 && report.score <= 100);
  assert.ok(report.matchingSkills.includes("excel") || report.matchingSkills.includes("sql"));
  assert.ok(report.missingKeywords.includes("stakeholder") || report.missingKeywords.includes("reporting"));
  assert.match(report.disclaimer, /not a guarantee/i);
  assert.match(report.regenerationPolicy, /2 more times within 24 hours/);
  assert.equal(hashMatchInput("Excel  SQL"), hashMatchInput("excel sql"));

  const notes = validateJdMatchAiNotes({
    recommendations: ["Use only real experience."],
    missingExperience: ["Stakeholder reporting is not evidenced."],
    improvementNotes: ["Keep headings standard."],
  });
  assert.equal(notes.recommendations.length, 1);

  for (const documentType of ["personal_statement", "statement_of_purpose"] as const) {
    const ps = buildCareerDocumentMessages({
      documentType,
      fullName: "Amaka Okonkwo",
      targetRole: "MSc Global Health",
      programOrDegree: "MSc Global Health",
      university: "University of Leeds",
      careerGoals: "Work in public health analysis",
      experienceDetails: "NYSC programme assistant preparing reports",
      education: "B.Sc. Economics",
    });
    assert.match(ps[0].content, /500 to 650 words/);
    assert.doesNotMatch(ps[0].content, /CV format MUST follow/);
    assert.match(ps[1].content, /MSc Global Health/);
    assert.match(ps[1].content, /University of Leeds/);
    assert.match(ps[1].content, /public health analysis/);
  }

  const cvPrompt = buildCareerDocumentMessages({
    documentType: "cv",
    fullName: "Amaka Okonkwo",
    targetRole: "Graduate Analyst",
  });
  assert.match(cvPrompt[0].content, /CV format MUST follow/);

  console.log("All Phase 2 unit checks passed.");
}

main().catch((err) => {
  console.error("FAIL ", err);
  process.exit(1);
});
