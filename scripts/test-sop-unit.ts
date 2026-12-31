import assert from "node:assert/strict";
import {
  buildStudentVisaSopPrompt,
  missingStudentVisaSopFields,
  sopRedFlagNeeded,
  type StudentVisaSopInput,
} from "../src/lib/student-visa-sop";
import { SOP_STUDENT_VISA_SERVICE } from "../src/lib/config";
import { isSopStudentVisaTransaction, isSupportingStatementTransaction, planFromAmounts } from "../src/lib/payment";

const complete: StudentVisaSopInput = {
  fullName: "Adaeze Nwosu",
  nationality: "Nigerian",
  destinationCountry: "UK",
  university: "University of Leeds",
  courseTitle: "MBA",
  startDateDuration: "September 2026, 1 Year",
  highestQualification: "BSc Nursing, University of Lagos, 2023",
  workExperience: "Staff nurse, Sample Clinic, patient care and ward records",
  whyCourse: "I am changing from nursing to an MBA because I want to manage clinic operations.",
  whyUniCountry: "Leeds offers a one-year MBA with a healthcare management pathway.",
  whyNotHome: "The Leeds MBA includes a placement module that is not offered on the local MBA I reviewed.",
  immediatePlan: "Return to Nigeria and work as a clinic operations manager.",
  fundingSource: "Parents/Family Sponsor",
  financialDetails: "Sponsored by my father, a civil engineer.",
};

assert.equal(SOP_STUDENT_VISA_SERVICE.code, "sop_student_visa_week");
assert.equal(SOP_STUDENT_VISA_SERVICE.amountKobo, 1_000_000);
assert.deepEqual(missingStudentVisaSopFields({ fullName: "Adaeze Nwosu" }).includes("nationality"), true);
assert.deepEqual(missingStudentVisaSopFields(complete), []);
assert.equal(sopRedFlagNeeded("BSc Nursing, University of Lagos, 2023", "MBA", "I like business."), true);
assert.equal(sopRedFlagNeeded("BSc Nursing, University of Lagos, 2023", "MBA", complete.whyCourse), false);
assert.equal(sopRedFlagNeeded("BSc Computer Science", "MSc Data Science", "The course continues my computing degree."), false);

const prompt = buildStudentVisaSopPrompt(complete);
for (const value of [
  "Adaeze Nwosu",
  "Nigerian",
  "UK",
  "University of Leeds",
  "MBA",
  "September 2026, 1 Year",
  "BSc Nursing, University of Lagos, 2023",
  "Staff nurse, Sample Clinic, patient care and ward records",
  complete.whyCourse,
  complete.whyUniCountry,
  complete.whyNotHome,
  complete.immediatePlan,
  "Parents/Family Sponsor",
  "Sponsored by my father, a civil engineer.",
]) {
  assert.ok(prompt.includes(value), `prompt includes ${value}`);
}
assert.equal(prompt.includes("Study Gaps:"), false);
assert.equal(prompt.includes("Long-Term:"), false);
assert.equal(prompt.includes("Study Gaps: N/A"), false);
assert.equal(prompt.includes("["), false);
assert.match(prompt, /700-900 words/);
assert.match(prompt, /British English/);

assert.equal(isSopStudentVisaTransaction({ metadata: { service_code: "sop_student_visa_week" } }), true);
assert.equal(isSopStudentVisaTransaction({ metadata: { service_code: "supporting_statement_week" } }), false);
assert.equal(isSupportingStatementTransaction({ metadata: { service_code: "sop_student_visa_week" }, amount: 1_000_000 }), false);
assert.equal(planFromAmounts(1_000_000, 1_000_000), null);

console.log("All Student Visa SoP unit checks passed.");
