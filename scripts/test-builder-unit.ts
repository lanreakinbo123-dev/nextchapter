import assert from "node:assert/strict";
import {
  documentFromSlug,
  experienceLevelFromChoice,
  recommendedCvTemplates,
  stepsForDocument,
} from "../src/lib/builder-flow";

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
assert.ok(stepsForDocument("cv", "upload").includes("upload"));
assert.deepEqual(stepsForDocument("cover_letter")[0], "target");
assert.deepEqual(stepsForDocument("personal_statement")[0], "programme");
assert.deepEqual(stepsForDocument("statement_of_purpose")[0], "programme");
assert.ok(recommendedCvTemplates("student").includes("clean"));
assert.ok(recommendedCvTemplates("senior").includes("sidebar"));

console.log("All builder unit checks passed.");
