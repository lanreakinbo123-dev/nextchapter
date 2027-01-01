import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  documentFromSlug,
  experienceHeading,
  experienceLevelFromChoice,
  recommendedCvTemplates,
  stepsForDocument,
} from "../src/lib/builder-flow";
import { safeNextPath } from "../src/lib/google-auth";
import { QUALIFICATIONS } from "../src/lib/builder-options";

assert.equal(QUALIFICATIONS.includes("MPA (Master of Public Administration)"), true, "qualification dropdown includes MPA");
assert.equal(documentFromSlug("cv"), "cv");
assert.equal(documentFromSlug("cover-letter"), "cover_letter");
assert.equal(documentFromSlug("personal-statement"), "personal_statement");
assert.equal(documentFromSlug("statement-of-purpose"), "statement_of_purpose");
assert.equal(documentFromSlug("unknown"), null);

assert.equal(experienceLevelFromChoice("none"), "student");
assert.equal(experienceLevelFromChoice("1-3"), "entry");
assert.equal(experienceLevelFromChoice("4-6"), "mid");
assert.equal(experienceLevelFromChoice("7-10"), "senior");
assert.equal(experienceLevelFromChoice("10+"), "senior");

const cvSteps = stepsForDocument("cv", "create");
assert.deepEqual(cvSteps.slice(0, 4), ["start", "experience", "template", "contact"]);
assert.equal(cvSteps.at(-1), "finalise");
assert.ok(cvSteps.includes("custom"));
assert.equal(cvSteps[cvSteps.indexOf("extras") + 1], "custom");
assert.ok(stepsForDocument("cv", "upload").includes("upload"));
assert.deepEqual(stepsForDocument("cover_letter")[0], "target");
assert.ok(stepsForDocument("cover_letter").includes("template"));
assert.deepEqual(stepsForDocument("personal_statement")[0], "programme");
assert.ok(stepsForDocument("personal_statement").includes("template"));
assert.deepEqual(stepsForDocument("statement_of_purpose"), ["sop_applicant", "sop_background", "sop_course", "sop_career", "sop_finance", "template", "finalise"]);
assert.ok(stepsForDocument("statement_of_purpose").includes("template"));
assert.ok(recommendedCvTemplates("student").includes("clean"));
assert.ok(recommendedCvTemplates("senior").includes("sidebar"));
assert.equal(experienceHeading("7-10", "senior"), "7–10 years of experience");
assert.equal(existsSync("src/app/supporting-statement-generator/page.tsx"), false, "supporting statement page file is deleted");
assert.equal(existsSync("src/app/api/supporting-statement/checkout/route.ts"), false, "supporting statement checkout route is deleted");
assert.equal(safeNextPath("/linkedin-profile-optimiser"), "/linkedin-profile-optimiser");
assert.equal(safeNextPath("/pricing"), "/pricing");
assert.equal(safeNextPath("/build/cv?step=finalise"), "/build/cv?step=finalise");
assert.equal(safeNextPath("https://evil.example"), undefined);
assert.equal(safeNextPath("//evil.example"), undefined);

assert.equal(existsSync("src/app/job-description-cv-matcher/page.tsx"), false, "matcher page file is deleted");
assert.equal(existsSync("src/app/api/jd-matcher/checkout/route.ts"), false, "matcher checkout route is deleted");
assert.equal(existsSync("src/components/JdMatcher.tsx"), false, "matcher UI component is deleted");

const uiFiles = [
  "src/components/Navbar.tsx",
  "src/components/Footer.tsx",
  "src/components/Hero.tsx",
  "src/components/ServicePromos.tsx",
  "src/components/DocumentStudio.tsx",
  "src/app/page.tsx",
  "src/app/pricing/page.tsx",
];
for (const file of uiFiles) {
  const source = readFileSync(file, "utf8");
  assert.equal(source.includes("job-description-cv-matcher"), false, `${file} does not link the matcher`);
  assert.equal(source.includes("CV Matcher"), false, `${file} does not mention the matcher`);
}

const googleSurfaces = [
  "src/components/AuthPanel.tsx",
  "src/components/Navbar.tsx",
  "src/components/DocumentStudio.tsx",
  "src/components/LinkedInOptimiser.tsx",
  "src/components/Pricing.tsx",
];
for (const file of googleSurfaces) {
  const source = readFileSync(file, "utf8");
  assert.ok(source.includes("Continue with Google") || source.includes("AuthPanel"), `${file} offers Google sign-in`);
}
assert.ok(readFileSync("src/components/AuthPanel.tsx", "utf8").includes("Continue with Google"));
assert.ok(readFileSync("src/components/builder/BuilderWizard.tsx", "utf8").includes("Pick a CV template"));
assert.ok(readFileSync("src/components/builder/BuilderWizard.tsx", "utf8").includes("aspect-[210/297]"));
assert.ok(readFileSync("src/components/builder/BuilderWizard.tsx", "utf8").includes("Choose later"));
assert.ok(readFileSync("src/components/builder/BuilderWizard.tsx", "utf8").includes("Suggest bullet points"));
assert.ok(readFileSync("src/components/builder/BuilderWizard.tsx", "utf8").includes("Currently work here"));
assert.ok(readFileSync("src/components/builder/BuilderWizard.tsx", "utf8").includes("Certifications"));
assert.ok(readFileSync("src/components/builder/BuilderWizard.tsx", "utf8").includes("Custom sections"));
assert.ok(readFileSync("src/components/builder/BuilderFields.tsx", "utf8").includes('role="combobox"'));
assert.ok(readFileSync("src/components/builder/BuilderFields.tsx", "utf8").includes("<select"));
assert.ok(readFileSync("src/lib/builder-options.ts", "utf8").includes("SSCE/WAEC/NECO"));
assert.ok(readFileSync("src/lib/builder-options.ts", "utf8").includes("Bachelor of Social Sciences (BSSc)"));

console.log("All builder unit checks passed.");
