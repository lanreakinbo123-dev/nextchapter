import { completeAi } from "@/lib/ai/service";
import { delimitUntrusted } from "@/lib/ai/prompt-guard";
import { SERVICE_CODES } from "@/lib/config";

export type SupportingStatementInput = {
  fullName: string;
  jobTitle: string;
  organisation?: string;
  jobDescription?: string;
  personSpecification?: string;
  experience: string;
  qualifications?: string;
  cvText?: string;
};

export function missingSupportingStatementFields(input: SupportingStatementInput): string | null {
  if (!input.fullName.trim()) return "Enter your name.";
  if (!input.jobTitle.trim()) return "Enter the job title.";
  if (!input.jobDescription?.trim() && !input.personSpecification?.trim()) {
    return "Paste the job description or the person specification. One of those is required.";
  }
  if (!input.experience.trim() && !input.cvText?.trim()) {
    return "Add your real experience, or upload a CV that contains it.";
  }
  return null;
}

export async function generateSupportingStatement(input: SupportingStatementInput): Promise<string> {
  const result = await completeAi({
    serviceCode: SERVICE_CODES.supportingStatement,
    containsRealUserData: true,
    testDoubleKind: "supporting",
    temperature: 0.4,
    messages: [
      {
        role: "system",
        content: [
          "You write professional supporting statements for any role, sector, institution, or country, including Nigeria, the UK, and elsewhere.",
          "Address essential and desirable criteria when they are supplied, using only examples from the applicant's real experience and qualifications.",
          "Use a natural professional tone. Do not invent employers, qualifications, dates, achievements, or duties.",
          "If evidence for a criterion is missing, insert a visible placeholder such as [Add evidence of…] and keep the rest of the statement honest.",
          "Return the supporting statement as plain text with short headings where useful. Do not format it as a CV.",
        ].join(" "),
      },
      {
        role: "user",
        content: [
          `Applicant name: ${input.fullName.trim()}`,
          `Job title: ${input.jobTitle.trim()}`,
          `Employer or organisation: ${input.organisation?.trim() || "not supplied"}`,
          delimitUntrusted("JOB_DESCRIPTION", input.jobDescription || "not supplied", 8000),
          delimitUntrusted("PERSON_SPECIFICATION", input.personSpecification || "not supplied", 8000),
          delimitUntrusted("EXPERIENCE", input.experience || "not supplied", 8000),
          delimitUntrusted("QUALIFICATIONS", input.qualifications || "not supplied", 4000),
          delimitUntrusted("CV_TEXT", input.cvText || "not supplied", 8000),
        ].join("\n"),
      },
    ],
  });
  return result.text.trim();
}
