export type BuilderDocument = "cv" | "cover_letter" | "personal_statement" | "statement_of_purpose";

export type BuilderStepId =
  | "start"
  | "upload"
  | "experience"
  | "template"
  | "contact"
  | "work"
  | "education"
  | "skills"
  | "summary"
  | "extras"
  | "custom"
  | "target"
  | "programme"
  | "motivation"
  | "sop_applicant"
  | "sop_background"
  | "sop_course"
  | "sop_career"
  | "sop_finance"
  | "finalise";

export const BUILDER_DOCUMENTS: Array<{
  id: BuilderDocument;
  slug: string;
  label: string;
  cta: string;
}> = [
  { id: "cv", slug: "cv", label: "CV", cta: "Create a CV" },
  { id: "cover_letter", slug: "cover-letter", label: "Cover letter", cta: "Cover letter" },
  { id: "personal_statement", slug: "personal-statement", label: "Personal statement", cta: "Personal statement" },
  { id: "statement_of_purpose", slug: "statement-of-purpose", label: "Statement of Purpose (Student Visa)", cta: "Statement of Purpose (Student Visa)" },
];

export const EXPERIENCE_CHOICES = [
  { id: "none", label: "No experience", hint: "Student, first job, or just starting", level: "student" },
  { id: "1-3", label: "1–3 years", hint: "Internships, unpaid and volunteer work", level: "entry" },
  { id: "4-6", label: "4–6 years", hint: "Established in your field", level: "mid" },
  { id: "7-10", label: "7–10 years", hint: "Experienced specialist", level: "senior" },
  { id: "10+", label: "10+ years", hint: "Senior specialist or lead", level: "senior" },
] as const;

export function documentFromSlug(slug: string): BuilderDocument | null {
  return BUILDER_DOCUMENTS.find((item) => item.slug === slug)?.id ?? null;
}

export function slugFromDocument(documentType: BuilderDocument): string {
  return BUILDER_DOCUMENTS.find((item) => item.id === documentType)?.slug || "cv";
}

export function experienceLevelFromChoice(choice: string): string {
  return EXPERIENCE_CHOICES.find((item) => item.id === choice)?.level || "entry";
}

export function experienceHeading(choice: string, level: string): string {
  const match = EXPERIENCE_CHOICES.find((item) => item.id === choice);
  if (match) return `${match.label} of experience`;
  if (level === "student") return "No experience";
  if (level === "senior") return "7+ years of experience";
  if (level === "mid") return "4–6 years of experience";
  return "1–3 years of experience";
}

export function stepsForDocument(documentType: BuilderDocument, startMode: "create" | "upload" = "create"): BuilderStepId[] {
  if (documentType === "cv") {
    if (startMode === "upload") {
      return ["start", "upload", "experience", "template", "contact", "finalise"];
    }
    return ["start", "experience", "template", "contact", "work", "education", "skills", "summary", "extras", "custom", "finalise"];
  }
  if (documentType === "cover_letter") {
    return ["target", "contact", "summary", "template", "finalise"];
  }
  if (documentType === "statement_of_purpose") {
    return ["sop_applicant", "sop_background", "sop_course", "sop_career", "sop_finance", "template", "finalise"];
  }
  return ["programme", "contact", "motivation", "summary", "template", "finalise"];
}

export function recommendedCvTemplates(level: string): string[] {
  if (level === "student" || level === "entry") return ["clean", "compact", "navysidebar"];
  return ["sidebar", "navy", "serif", "banded"];
}

export function builderPath(documentType: BuilderDocument, step?: BuilderStepId): string {
  const path = `/build/${slugFromDocument(documentType)}`;
  return step ? `${path}?step=${step}` : path;
}
