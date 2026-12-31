import assert from "node:assert/strict";
import {
  SOP_GENERATION_ERROR,
  buildStudentVisaSopLengthRetryPrompt,
  buildStudentVisaSopPrompt,
  countWords,
  missingStudentVisaSopFields,
  sopRedFlagNeeded,
  sopWordCountNeedsRetry,
  type StudentVisaSopInput,
} from "../src/lib/student-visa-sop";
import { generateCareerDocument, SopGenerationError } from "../src/lib/ai-generator";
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
assert.match(prompt, /between 700 and 900 words/);
assert.match(prompt, /aim for about 800/);
assert.match(prompt, /substantial paragraph or two/);
assert.match(prompt, /British English/);
assert.equal(countWords("one two three"), 3);
assert.equal(sopWordCountNeedsRetry(614), true);
assert.equal(sopWordCountNeedsRetry(649), true);
assert.equal(sopWordCountNeedsRetry(650), false);
assert.equal(sopWordCountNeedsRetry(800), false);
assert.equal(sopWordCountNeedsRetry(950), false);
assert.equal(sopWordCountNeedsRetry(951), true);
assert.match(buildStudentVisaSopLengthRetryPrompt("Short draft.", 614), /Expand/);
assert.match(buildStudentVisaSopLengthRetryPrompt("Long draft.", 980), /Trim/);
assert.match(buildStudentVisaSopLengthRetryPrompt("Short draft.", 614), /Do not add new facts/);

assert.equal(isSopStudentVisaTransaction({ metadata: { service_code: "sop_student_visa_week" } }), true);
assert.equal(isSopStudentVisaTransaction({ metadata: { service_code: "supporting_statement_week" } }), false);
assert.equal(isSupportingStatementTransaction({ metadata: { service_code: "sop_student_visa_week" }, amount: 1_000_000 }), false);
assert.equal(planFromAmounts(1_000_000, 1_000_000), null);

async function runGenerationChecks() {
  const previousDouble = process.env.AI_TEST_DOUBLE;
  const previousDb = process.env.DATABASE_URL;
  process.env.AI_TEST_DOUBLE = "1";
  delete process.env.DATABASE_URL;

  const generated = await generateCareerDocument({
    documentType: "statement_of_purpose",
    fullName: complete.fullName,
    targetRole: complete.courseTitle,
    university: complete.university,
    studentVisaSop: complete,
  });
  const words = countWords(generated.content);
  assert.ok(words >= 700 && words <= 900, `retry path returns 700-900 words, got ${words}`);
  assert.equal(generated.content.includes("["), false);
  assert.equal(generated.content.includes("a citizen of Nigerian"), false);

  process.env.AI_TEST_DOUBLE = "0";
  delete process.env.OPENAI_API_KEY;
  let failed = false;
  try {
    await generateCareerDocument({
      documentType: "statement_of_purpose",
      fullName: complete.fullName,
      targetRole: complete.courseTitle,
      university: complete.university,
      studentVisaSop: complete,
    });
  } catch (err) {
    failed = err instanceof SopGenerationError && err.message === SOP_GENERATION_ERROR;
  }
  assert.equal(failed, true, "failed SoP generation returns the retryable error instead of the raw-answer fallback");

  if (previousDouble === undefined) delete process.env.AI_TEST_DOUBLE;
  else process.env.AI_TEST_DOUBLE = previousDouble;
  if (previousDb === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDb;
}

runGenerationChecks()
  .then(() => {
    console.log("All Student Visa SoP unit checks passed.");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
