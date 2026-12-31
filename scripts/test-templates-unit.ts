import assert from "node:assert/strict";
import mammoth from "mammoth";
import { CV_TEMPLATES, NEW_CV_TEMPLATE_IDS } from "../src/lib/cv-templates";
import { LETTER_TEMPLATES, NEW_LETTER_TEMPLATE_IDS } from "../src/lib/letter-templates";
import { buildCvPdfBuffer } from "../src/lib/pdf-generator";
import { createCvDocx } from "../src/lib/docx-builder";
import { buildLetterPdfBuffer } from "../src/lib/letter-pdf";
import { createLetterDocx } from "../src/lib/letter-docx";
import { SAMPLE_COVER_LETTER, SAMPLE_CV_NEW, SAMPLE_PERSONAL_STATEMENT, SAMPLE_STATEMENT_OF_PURPOSE } from "../src/lib/sample-documents";
import { recommendedCvTemplates, stepsForDocument } from "../src/lib/builder-flow";
import { breakLongTokens } from "../src/lib/text-wrap";

assert.equal(CV_TEMPLATES.length, 12);
assert.equal(LETTER_TEMPLATES.length, 12);
assert.deepEqual(
  LETTER_TEMPLATES.map((template) => template.id).sort(),
  CV_TEMPLATES.map((template) => template.id).sort()
);
assert.ok(stepsForDocument("cover_letter").includes("template"));
assert.ok(stepsForDocument("personal_statement").includes("template"));
assert.ok(stepsForDocument("statement_of_purpose").includes("template"));
assert.ok(recommendedCvTemplates("student").includes("clean"));
assert.ok(recommendedCvTemplates("senior").includes("sidebar"));

const pdfNeedles = ["Foundations", "VOLUNTEERING"];
assert.ok(breakLongTokens("oluwaseun.adebayo-williams@examplemail.com").includes("\u200b"));
assert.equal(SAMPLE_CV_NEW.email, "oluwaseun.adebayo-williams@examplemail.com");

async function main() {
  for (const id of NEW_CV_TEMPLATE_IDS) {
    const pdf = buildCvPdfBuffer(SAMPLE_CV_NEW, id);
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF", `${id} PDF header`);
    const pdfText = pdf.toString("latin1");
    for (const needle of pdfNeedles) {
      assert.ok(pdfText.includes(needle), `${id} PDF includes ${needle}`);
    }
    const docx = await createCvDocx(SAMPLE_CV_NEW, id);
    assert.equal(docx.subarray(0, 2).toString(), "PK", `${id} DOCX header`);
    const extracted = await mammoth.extractRawText({ buffer: docx });
    assert.ok(extracted.value.includes("Foundations"), `${id} DOCX includes certifications`);
    assert.ok(/volunteering/i.test(extracted.value), `${id} DOCX includes Volunteering`);
  }

  const letterCases = [
    { label: "cover letter", data: SAMPLE_COVER_LETTER, needle: "Graduate Analyst" },
    { label: "personal statement", data: SAMPLE_PERSONAL_STATEMENT, needle: "Personal Statement" },
    { label: "statement of purpose", data: SAMPLE_STATEMENT_OF_PURPOSE, needle: "Statement of Purpose" },
  ];

  for (const id of [...NEW_LETTER_TEMPLATE_IDS, "navysidebar" as const]) {
    for (const item of letterCases) {
      const pdf = buildLetterPdfBuffer(item.data, id);
      assert.equal(pdf.subarray(0, 4).toString(), "%PDF", `${id} ${item.label} PDF`);
      const pdfText = pdf.toString("latin1");
      assert.ok(/amaka/i.test(pdfText) && /okonkwo/i.test(pdfText), `${id} ${item.label} PDF includes the name`);
      const docx = await createLetterDocx(item.data, id);
      assert.equal(docx.subarray(0, 2).toString(), "PK", `${id} ${item.label} DOCX`);
      const extracted = await mammoth.extractRawText({ buffer: docx });
      assert.ok(/amaka okonkwo/i.test(extracted.value), `${id} ${item.label} DOCX includes the name`);
      assert.ok(extracted.value.includes(item.needle) || extracted.value.includes("sample"), `${id} ${item.label} DOCX includes body or title`);
    }
  }

  console.log("All template unit checks passed.");
}

void main();
