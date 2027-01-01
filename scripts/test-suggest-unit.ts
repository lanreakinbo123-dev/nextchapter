import assert from "node:assert/strict";
import { filterSuggestions, formatJobPeriod, QUALIFICATIONS, yearOptions } from "../src/lib/builder-options";
import {
  buildSuggestPrompt,
  containsBracket,
  containsMetaPhrase,
  dropBracketedSuggestions,
  fallbackSuggestions,
  payloadHasBrackets,
  payloadIsReadyToUse,
  validateSuggestPayload,
} from "../src/lib/suggest";
import { visibleCustomSections, type CvData } from "../src/lib/cv-templates";
import { buildCvPdfBuffer } from "../src/lib/pdf-generator";
import { createCvDocx } from "../src/lib/docx-builder";
import { SAMPLE_CV } from "../src/lib/sample-documents";
import { roleCount } from "../src/lib/suggest-banks";

function assertNoBrackets(values: Array<string | undefined>, label: string) {
  for (const value of values) {
    assert.equal(containsBracket(value || ""), false, `${label} contains a square bracket: ${value}`);
  }
}

assert.deepEqual(filterSuggestions(["Data Analyst", "Teacher"], "da"), ["Data Analyst"]);
assert.deepEqual(filterSuggestions(["Accounting", "Architecture", "Law"], "a", true), ["Accounting", "Architecture"]);
assert.equal(QUALIFICATIONS.includes("HND"), true);
assert.equal(QUALIFICATIONS.includes("Other"), true);
assert.equal(QUALIFICATIONS.includes("MPA (Master of Public Administration)"), true);
assert.equal(QUALIFICATIONS.indexOf("MPA (Master of Public Administration)") > QUALIFICATIONS.indexOf("LLM"), true);
assert.equal(QUALIFICATIONS.indexOf("MPA (Master of Public Administration)") < QUALIFICATIONS.indexOf("PhD"), true);
for (const qualification of [
  "MPH (Master of Public Health)",
  "MEd",
  "MSW (Master of Social Work)",
  "MRes",
  "MFA",
  "MLIS",
  "PGCE",
  "DBA",
  "MD",
]) {
  assert.equal((QUALIFICATIONS as readonly string[]).includes(qualification), true, `qualification list includes ${qualification}`);
}
assert.deepEqual(filterSuggestions(QUALIFICATIONS, "MPA"), ["MPA (Master of Public Administration)"]);
assert.deepEqual(filterSuggestions(QUALIFICATIONS, "Master of Public"), [
  "MPA (Master of Public Administration)",
  "MPH (Master of Public Health)",
]);
assert.equal(yearOptions()[0], String(new Date().getFullYear()));
assert.equal(yearOptions().length, 61);
assert.equal(
  formatJobPeriod({ entryMonth: "January", entryYear: "2022", exitMonth: "March", exitYear: "2024", current: true }),
  "January 2022 — Present"
);

const bullets = validateSuggestPayload("bullets", {
  items: ["One", "Two", "Three", "Four", "Five", "Six"],
});
assert.equal(bullets.items?.length, 6);
assert.throws(() => validateSuggestPayload("skills", { items: ["Too few"] }));

assert.equal(containsBracket("Analysed [dataset or business area] to identify a trend."), true);
assert.equal(containsBracket("Built weekly Excel dashboards that helped managers track sales."), false);
assert.equal(containsMetaPhrase("taken only from the details supplied"), true);

const dropped = dropBracketedSuggestions({
  type: "bullets",
  source: "ai",
  items: [
    "Prepared weekly Excel reports that helped managers track sales performance.",
    "Analysed [dataset or business area] to identify [trend or insight].",
    "Cleaned source files and flagged missing records before the monthly pack was issued.",
    "Built summary tables that made team results easier to compare.",
    "Documented reporting steps so a colleague could repeat the same checks.",
    "Turned raw exports into a one-page summary for a non-technical audience.",
    "Investigated unusual figures and explained the likely cause in a short note.",
  ],
});
assert.equal(dropped.items?.length, 6);
assertNoBrackets(dropped.items || [], "dropped bullets");
assert.equal(payloadHasBrackets(dropped), false);

const fallback = fallbackSuggestions({ type: "summary", jobTitle: "Data Analyst" });
assert.equal(fallback.source, "fallback");
assert.equal(fallback.items?.length, 4);
assert.match(fallback.items?.[0] || "", /^Data analyst/i);
assert.equal((fallback.items || []).some((item) => /details supplied|invent achievements|experience in Data Analyst/i.test(item)), false);
assert.equal((fallback.items || []).every((item) => (item.match(/[.!?]/g) || []).length >= 2), true);
assertNoBrackets(fallback.items || [], "fallback summaries");
assert.equal(payloadIsReadyToUse(fallback, { type: "summary", jobTitle: "Data Analyst" }), true);

const analystBullets = fallbackSuggestions({ type: "bullets", jobTitle: "Data Analyst" });
assert.equal(analystBullets.items?.length, 7);
assert.match(analystBullets.items?.[0] || "", /Excel|report|dataset/i);
assertNoBrackets(analystBullets.items || [], "fallback bullets");
assert.equal(payloadIsReadyToUse(analystBullets, { type: "bullets", jobTitle: "Data Analyst" }), true);

const analystSkills = fallbackSuggestions({ type: "skills", jobTitle: "Data Analyst" });
assert.ok((analystSkills.items?.length || 0) >= 12);
assertNoBrackets(analystSkills.items || [], "fallback skills");
assert.equal(payloadIsReadyToUse(analystSkills, { type: "skills", jobTitle: "Data Analyst" }), true);

const ops = fallbackSuggestions({ type: "summary", jobTitle: "Operations manager" });
assert.match(ops.items?.[0] || "", /Operations manager/i);
assertNoBrackets(ops.items || [], "operations summaries");
assert.equal(payloadIsReadyToUse(ops, { type: "summary", jobTitle: "Operations manager" }), true);

const coverInput = { type: "cover_points" as const, targetRole: "Graduate Analyst", targetCompany: "Sample Bank" };
const cover = fallbackSuggestions(coverInput);
assertNoBrackets([...(cover.openings || []), ...(cover.strengths || [])], "fallback cover");
assert.equal((cover.strengths || []).every((item) => item.startsWith("I ")), true);
assert.equal(payloadIsReadyToUse(cover, coverInput), true);

const statementInput = {
  type: "statement_points" as const,
  programme: "MSc Global Health",
  university: "University of Leeds",
};
const statement = fallbackSuggestions(statementInput);
const statementText = [...(statement.motivation || []), ...(statement.goals || []), ...(statement.experience || [])];
assertNoBrackets(statementText, "fallback statement");
assert.equal(statementText.some((item) => /University of Leeds/.test(item)), true);
assert.equal((statement.goals || []).every((item) => /will|aim|hope/i.test(item)), true);
assert.equal((statement.goals || []).some((item) => /set a goal/i.test(item)), false);
assert.equal(payloadIsReadyToUse(statement, statementInput), true);

const prompts = [
  buildSuggestPrompt({ type: "bullets", jobTitle: "Data Analyst", employer: "Sample Civic Hub" }),
  buildSuggestPrompt({ type: "skills", jobTitle: "Operations manager" }),
  buildSuggestPrompt({ type: "summary", jobTitle: "Data Analyst", experienceLevel: "mid" }),
  buildSuggestPrompt(coverInput),
  buildSuggestPrompt(statementInput),
];
for (const prompt of prompts) {
  assert.equal(prompt.includes("["), false, "prompt must not include square brackets");
  assert.equal(prompt.includes("]"), false, "prompt must not include square brackets");
  assert.equal(/\[X%\]|placeholder such as/i.test(prompt), false);
}
assert.match(prompts[4], /University of Leeds/);
assert.match(prompts[4], /future tense/i);
assert.match(prompts[3], /Sample Bank/);
assert.match(prompts[3], /complete first-person sentence/i);

assert.ok(roleCount() >= 40, "fallback bank covers at least 40 roles");

const cv: CvData = {
  ...SAMPLE_CV,
  customSections: [{ heading: "Volunteering", content: "Supported a community reading club." }],
};
assert.equal(visibleCustomSections(cv)[0]?.heading, "Volunteering");

const pdf = buildCvPdfBuffer(cv, "clean");
assert.ok(pdf.subarray(0, 4).toString() === "%PDF");
assert.ok(pdf.toString("latin1").includes("Volunteering") || pdf.length > 500);

async function main() {
  const docx = await createCvDocx(cv, "clean");
  assert.equal(docx.subarray(0, 2).toString(), "PK");
  console.log("All suggest unit checks passed.");
}

void main();
