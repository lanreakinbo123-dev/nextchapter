export const SOP_DESTINATION_COUNTRIES = [
  "UK",
  "Canada",
  "USA",
  "Australia",
  "Germany",
  "Ireland",
  "Netherlands",
  "France",
  "New Zealand",
  "Other",
] as const;

export const SOP_FUNDING_SOURCES = [
  "Personal Savings",
  "Parents/Family Sponsor",
  "Education Loan",
  "Scholarship",
  "Employer Sponsor",
  "Other",
] as const;

export const SOP_HOME_TIES = [
  "Family/dependants",
  "Family business",
  "Property/assets",
  "Job offer/industry demand back home",
] as const;

export const SOP_RED_FLAG_TIP =
  "Changing fields (e.g. Nursing to an MBA)? Briefly explain why in 'Why this course' so we can build a logical bridge instead of leaving an unexplained career jump.";

export type StudentVisaSopInput = {
  fullName: string;
  nationality: string;
  destinationCountry: string;
  destinationCountryOther?: string;
  university: string;
  courseTitle: string;
  startDateDuration: string;
  highestQualification: string;
  workExperience?: string;
  studyGaps?: string;
  whyCourse: string;
  whyUniCountry: string;
  whyNotHome: string;
  immediatePlan: string;
  longTermGoal?: string;
  homeTies?: string[];
  homeTiesNote?: string;
  costs?: string;
  fundingSource: string;
  financialDetails?: string;
};

const FIELD_GROUPS: Array<{ id: string; words: string[] }> = [
  { id: "health", words: ["nursing", "medicine", "pharmacy", "midwifery", "public health", "clinical"] },
  { id: "business", words: ["mba", "business", "management", "finance", "accounting", "marketing", "economics"] },
  { id: "computing", words: ["computer", "data science", "software", "informatics", "cyber", "information technology"] },
  { id: "engineering", words: ["engineering", "mechanical", "electrical", "civil", "chemical"] },
  { id: "law", words: ["law", "llb", "llm", "legal"] },
  { id: "education", words: ["education", "teaching", "pedagogy"] },
];

function clean(value: string | undefined): string {
  return (value || "").trim();
}

export function resolvedDestinationCountry(input: Pick<StudentVisaSopInput, "destinationCountry" | "destinationCountryOther">): string {
  if (input.destinationCountry === "Other") return clean(input.destinationCountryOther) || "Other";
  return clean(input.destinationCountry);
}

function fieldId(text: string): string | null {
  const value = text.toLowerCase();
  return FIELD_GROUPS.find((group) => group.words.some((word) => value.includes(word)))?.id || null;
}

export function sopRedFlagNeeded(highestQualification: string, courseTitle: string, whyCourse: string): boolean {
  const from = fieldId(highestQualification);
  const to = fieldId(courseTitle);
  if (!from || !to || from === to) return false;
  const explanation = whyCourse.toLowerCase();
  const mentionsBoth = FIELD_GROUPS.find((group) => group.id === from)?.words.some((word) => explanation.includes(word))
    && FIELD_GROUPS.find((group) => group.id === to)?.words.some((word) => explanation.includes(word));
  const explainsChange = /\b(because|transition|change|changing|from|bridge|move|moving|career)\b/.test(explanation);
  return !(mentionsBoth || explainsChange);
}

export function missingStudentVisaSopFields(input: Partial<StudentVisaSopInput>): string[] {
  const missing: string[] = [];
  if (!clean(input.fullName)) missing.push("full name");
  if (!clean(input.nationality)) missing.push("nationality");
  if (!clean(input.destinationCountry) || (input.destinationCountry === "Other" && !clean(input.destinationCountryOther))) {
    missing.push("destination country");
  }
  if (!clean(input.university)) missing.push("university");
  if (!clean(input.courseTitle)) missing.push("course");
  if (!clean(input.startDateDuration)) missing.push("start date and duration");
  if (!clean(input.highestQualification)) missing.push("highest qualification");
  if (!clean(input.whyCourse)) missing.push("why this course");
  if (!clean(input.whyUniCountry)) missing.push("why this university and country");
  if (!clean(input.whyNotHome)) missing.push("why not study at home");
  if (!clean(input.immediatePlan)) missing.push("immediate career plan");
  if (!clean(input.fundingSource)) missing.push("funding source");
  return missing;
}

export function containsPlaceholder(text: string): boolean {
  return text.includes("[") || text.includes("]");
}

export const SOP_GENERATION_ERROR =
  "We couldn't write your statement just now. Please try again in a minute. You haven't lost your answers or your access.";

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function sopWordCountNeedsRetry(count: number): boolean {
  return count < 650 || count > 950;
}

export function buildStudentVisaSopLengthRetryPrompt(draft: string, wordCount: number): string {
  const action = wordCount < 650 ? "Expand" : "Trim";
  return [
    `The draft below is ${wordCount} words. ${action} it so the final letter is between 700 and 900 words; aim for about 800.`,
    "Develop each of the six sections in its own substantial paragraph or two.",
    "Do not add new facts, universities, modules, financial figures, job offers, or personal details that are not already in the draft.",
    "Keep British English spelling. Do not use square brackets or placeholders. Return the statement only.",
    "Draft:",
    draft,
  ].join("\n");
}

function line(label: string, value: string | undefined): string {
  const text = clean(value);
  return text ? `- ${label}: ${text}` : "";
}

export function buildStudentVisaSopPrompt(input: StudentVisaSopInput): string {
  const country = resolvedDestinationCountry(input);
  const ties = [...(input.homeTies || []).filter(Boolean), clean(input.homeTiesNote)].filter(Boolean).join("; ");
  const history = [
    clean(input.highestQualification),
    clean(input.workExperience) ? `Work: ${clean(input.workExperience)}` : "",
    clean(input.studyGaps) ? `Study Gaps: ${clean(input.studyGaps)}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
  const financial = [
    clean(input.costs) ? `Costs: ${clean(input.costs)}` : "",
    `Funded by: ${clean(input.fundingSource)}${clean(input.financialDetails) ? ` (${clean(input.financialDetails)})` : ""}`,
  ]
    .filter(Boolean)
    .join(" | ");

  return [
    `Role: You are a senior International Education & Student Visa Consultant. Write a compelling, well-structured Student Visa Statement of Purpose (SoP) addressed to the Visa Officer / Immigration Authority of ${country}.`,
    `Objective: Prove beyond doubt that the applicant is a "Genuine Student" whose academic background, course selection, financial readiness, and post-study career plan in their home country justify the visa approval.`,
    "Applicant Data:",
    line("Name & Nationality", `${clean(input.fullName)}, ${clean(input.nationality)}`),
    line("Target Institution & Course", `${clean(input.courseTitle)} at ${clean(input.university)}, ${country}`),
    line("Intake & Duration", clean(input.startDateDuration)),
    line("Academic & Work History", history),
    line(
      "Course & Country Motivation",
      `Course: ${clean(input.whyCourse)} | Uni/Country: ${clean(input.whyUniCountry)} | Home Alternative: ${clean(input.whyNotHome)}`
    ),
    line(
      "Post-Study Career & Home Ties",
      [
        `Immediate Goal: ${clean(input.immediatePlan)}`,
        clean(input.longTermGoal) ? `Long-Term: ${clean(input.longTermGoal)}` : "",
        ties ? `Home Ties: ${ties}` : "",
      ]
        .filter(Boolean)
        .join(" | ")
    ),
    line("Financials", financial),
    "Writing Rules & Structure:",
    `1. Header & Opening: Address formally to "The Visa Officer, ${country} Immigration Authority / Embassy". Open with a clear statement of purpose introducing the applicant, the exact course, university, and intake date.`,
    "2. Academic & Professional Progression: Connect the applicant's previous degree and work experience logically to the chosen course. If there is a study gap, explain it transparently and positively using the provided facts.",
    "3. Why This Course, University, and Country: Articulate why this specific curriculum and destination offer unique value compared to local options in the applicant's home country.",
    "4. Post-Study Career Plan & Return Intent (Crucial): Clearly outline the applicant's career path upon returning home. Demonstrate how the degree will lead to strong employment/ROI in their home country and emphasise personal, family, or economic ties that ensure compliance with visa expiry rules.",
    "5. Financial Capacity: Break down how tuition fees (including any paid deposits) and living costs are comfortably covered without relying on unauthorised work, referencing the sponsor/savings details.",
    "6. Conclusion: Reiterate commitment to adhering strictly to all student visa conditions and academic regulations. Sign off formally.",
    "Tone & Constraints:",
    "- The final letter must be between 700 and 900 words; aim for about 800; develop each of the six sections in its own substantial paragraph or two.",
    "- Formal, ambitious, authentic, and logical.",
    "- Use British English spelling.",
    '- Avoid clichés (e.g., do not say "Since childhood I have dreamed..."). Focus on concrete academic modules, career ROI, and facts provided.',
    "- Never invent universities, modules, financial figures, or job offers not supplied by the user.",
    "- Never use square brackets, placeholder tokens, or notes that ask the user to fill in a missing detail.",
    "- Omit any optional detail that was not supplied. Do not write N/A.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function studentVisaSopFromRequest(body: Record<string, unknown>): StudentVisaSopInput {
  const ties = Array.isArray(body.homeTies) ? body.homeTies.map((item) => String(item)) : [];
  return {
    fullName: String(body.fullName || ""),
    nationality: String(body.nationality || ""),
    destinationCountry: String(body.destinationCountry || ""),
    destinationCountryOther: String(body.destinationCountryOther || ""),
    university: String(body.university || ""),
    courseTitle: String(body.courseTitle || body.programOrDegree || ""),
    startDateDuration: String(body.startDateDuration || ""),
    highestQualification: String(body.highestQualification || ""),
    workExperience: String(body.workExperience || ""),
    studyGaps: String(body.studyGaps || ""),
    whyCourse: String(body.whyCourse || ""),
    whyUniCountry: String(body.whyUniCountry || ""),
    whyNotHome: String(body.whyNotHome || ""),
    immediatePlan: String(body.immediatePlan || ""),
    longTermGoal: String(body.longTermGoal || ""),
    homeTies: ties,
    homeTiesNote: String(body.homeTiesNote || ""),
    costs: String(body.costs || ""),
    fundingSource: String(body.fundingSource || ""),
    financialDetails: String(body.financialDetails || ""),
  };
}
