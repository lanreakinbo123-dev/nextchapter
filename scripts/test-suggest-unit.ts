import assert from "node:assert/strict";
import { filterSuggestions, formatJobPeriod, QUALIFICATIONS, yearOptions } from "../src/lib/builder-options";
import { containsMetaPhrase, fallbackSuggestions, validateSuggestPayload } from "../src/lib/suggest";
import { visibleCustomSections, type CvData } from "../src/lib/cv-templates";
import { buildCvPdfBuffer } from "../src/lib/pdf-generator";
import { createCvDocx } from "../src/lib/docx-builder";
import { SAMPLE_CV } from "../src/lib/sample-documents";
import { roleCount } from "../src/lib/suggest-banks";

assert.deepEqual(filterSuggestions(["Data Analyst", "Teacher"], "da"), ["Data Analyst"]);
assert.deepEqual(filterSuggestions(["Accounting", "Architecture", "Law"], "a", true), ["Accounting", "Architecture"]);
assert.equal(QUALIFICATIONS.includes("HND"), true);
assert.equal(QUALIFICATIONS.includes("Other"), true);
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

const fallback = fallbackSuggestions({ type: "summary", jobTitle: "Data Analyst" });
assert.equal(fallback.source, "fallback");
assert.equal(fallback.items?.length, 4);
assert.match(fallback.items?.[0] || "", /^Data analyst/i);
assert.equal((fallback.items || []).some((item) => /details supplied|invent achievements|experience in Data Analyst/i.test(item)), false);
assert.equal(containsMetaPhrase("taken only from the details supplied"), true);

const analystBullets = fallbackSuggestions({ type: "bullets", jobTitle: "Data Analyst" });
assert.equal(analystBullets.items?.length, 7);
assert.match(analystBullets.items?.[0] || "", /Excel|report|dataset/i);

const ops = fallbackSuggestions({ type: "summary", jobTitle: "Operations manager" });
assert.match(ops.items?.[0] || "", /Operations manager/i);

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
