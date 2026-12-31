import { completeAiJson } from "@/lib/ai/service";
import { delimitUntrusted } from "@/lib/ai/prompt-guard";
import { validateAtsAiNotes } from "@/lib/ai/validate";
import { SERVICE_CODES } from "@/lib/config";
import { ATS_DISCLAIMER, ATS_PROMO_MESSAGE } from "@/lib/free-tool-copy";

export type AtsFinding = {
  area: string;
  severity: "high" | "medium" | "low";
  issue: string;
  recommendation: string;
};

export type AtsReport = {
  score: number;
  rubric: Array<{ name: string; max: number; earned: number; note: string }>;
  findings: AtsFinding[];
  missingSections: string[];
  keywordsFound: string[];
  keywordsMissing: string[];
  recommendations: string[];
  aiRecommendations: string[];
  keywordNotes: string[];
  aiEnriched: boolean;
  disclaimer: string;
  promoMessage: string;
};

const SECTION_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: "Contact details", pattern: /(email|e-mail|phone|mobile|\+234|@)/i },
  { name: "Profile or summary", pattern: /(profile|summary|objective|about me)/i },
  { name: "Work experience", pattern: /(experience|employment|work history|nysc)/i },
  { name: "Education", pattern: /(education|university|b\.sc|hnd|degree|polytechnic)/i },
  { name: "Skills", pattern: /(skills|competenc|proficienc)/i },
];

const COMMON_KEYWORDS = [
  "communication",
  "microsoft",
  "excel",
  "analysis",
  "stakeholder",
  "project",
  "report",
  "sql",
  "customer",
  "team",
];

export { ATS_DISCLAIMER, ATS_PROMO_MESSAGE };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function analyseCvText(text: string, targetRole = ""): AtsReport {
  const source = text || "";
  const lower = source.toLowerCase();
  const lines = source.split("\n").map((line) => line.trim()).filter(Boolean);
  const findings: AtsFinding[] = [];
  const missingSections: string[] = [];

  let structure = 20;
  for (const section of SECTION_PATTERNS) {
    if (!section.pattern.test(source)) {
      missingSections.push(section.name);
      structure -= 4;
      findings.push({
        area: "Structure",
        severity: "high",
        issue: `The CV does not clearly show a ${section.name.toLowerCase()} section.`,
        recommendation: `Add a clearly labelled ${section.name.toLowerCase()} section using a standard heading.`,
      });
    }
  }
  structure = clamp(structure, 0, 20);

  let formatting = 20;
  if (source.includes("\t\t") || /\|.+\|/.test(source)) {
    formatting -= 5;
    findings.push({
      area: "Formatting",
      severity: "medium",
      issue: "The CV appears to use tables or dense column-like separators.",
      recommendation: "Prefer a simple single-column layout with standard headings so applicant tracking systems can read the text in order.",
    });
  }
  if (lines.length < 8) {
    formatting -= 6;
    findings.push({
      area: "Formatting",
      severity: "high",
      issue: "Very little text was extracted from the file.",
      recommendation: "Upload a text-based PDF or Word file rather than a scanned image.",
    });
  }
  if (source.length > 12_000) {
    formatting -= 3;
    findings.push({
      area: "Formatting",
      severity: "low",
      issue: "The CV is unusually long.",
      recommendation: "Keep the CV focused. Most early-career CVs work best on one or two pages.",
    });
  }
  formatting = clamp(formatting, 0, 20);

  const roleTokens = targetRole
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((token) => token.length > 3);
  const keywordPool = Array.from(new Set([...COMMON_KEYWORDS, ...roleTokens]));
  const keywordsFound = keywordPool.filter((keyword) => lower.includes(keyword));
  const keywordsMissing = keywordPool.filter((keyword) => !lower.includes(keyword)).slice(0, 8);
  let keywords = Math.round((keywordsFound.length / Math.max(keywordPool.length, 1)) * 20);
  if (keywordsFound.length < 3) {
    findings.push({
      area: "Keywords",
      severity: "medium",
      issue: "Few common professional keywords were found.",
      recommendation: "Add skills and tools you have actually used, using the wording employers search for.",
    });
  }
  keywords = clamp(keywords, 0, 20);

  let readability = 20;
  const bulletCount = (source.match(/^[•\-\*]/gm) || []).length;
  if (bulletCount < 3) {
    readability -= 6;
    findings.push({
      area: "Readability",
      severity: "medium",
      issue: "The CV has few bullet points.",
      recommendation: "Use short bullet points for duties and achievements so recruiters and ATS software can scan the document.",
    });
  }
  if (!/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(source)) {
    readability -= 5;
    findings.push({
      area: "Readability",
      severity: "high",
      issue: "No email address was detected.",
      recommendation: "Place a professional email address in the contact section at the top of the CV.",
    });
  }
  readability = clamp(readability, 0, 20);

  let completeness = 20;
  if (!/\b(19|20)\d{2}\b/.test(source)) {
    completeness -= 6;
    findings.push({
      area: "Completeness",
      severity: "medium",
      issue: "No years or dates were detected.",
      recommendation: "Add start and end dates for education, NYSC, and work experience.",
    });
  }
  if (missingSections.length >= 3) completeness -= 8;
  completeness = clamp(completeness, 0, 20);

  const score = clamp(structure + formatting + keywords + readability + completeness, 0, 100);
  const recommendations = findings.map((finding) => finding.recommendation);
  if (!recommendations.length) {
    recommendations.push("Keep standard headings, real achievements, and role-specific keywords. Review the CV again before each application.");
  }

  return {
    score,
    rubric: [
      { name: "Structure and sections", max: 20, earned: structure, note: "Looks for contact details, profile, experience, education, and skills." },
      { name: "Formatting and ATS readability", max: 20, earned: formatting, note: "Flags tables, very short extracts, and unusually long files." },
      { name: "Keywords and skills", max: 20, earned: keywords, note: "Checks for common professional keywords and optional target-role terms." },
      { name: "Readability", max: 20, earned: readability, note: "Looks for bullets, contact details, and scannable text." },
      { name: "Completeness", max: 20, earned: completeness, note: "Looks for dates and the main sections a recruiter expects." },
    ],
    findings,
    missingSections,
    keywordsFound,
    keywordsMissing,
    recommendations,
    aiRecommendations: [],
    keywordNotes: [],
    aiEnriched: false,
    disclaimer: ATS_DISCLAIMER,
    promoMessage: ATS_PROMO_MESSAGE,
  };
}

export async function enrichAtsReport(report: AtsReport, cvText: string, targetRole: string): Promise<AtsReport> {
  try {
    const { data } = await completeAiJson(
      {
        serviceCode: SERVICE_CODES.atsChecker,
        containsRealUserData: true,
        testDoubleKind: "ats",
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You review CVs for Nigerian and international job applications. Return JSON with keys recommendations (string array) and keywordNotes (string array). Do not invent experience. Do not guarantee ATS approval or employment.",
          },
          {
            role: "user",
            content: [
              `Target role: ${targetRole || "not supplied"}`,
              `Current estimated score: ${report.score}`,
              delimitUntrusted("CV_TEXT", cvText, 8000),
            ].join("\n"),
          },
        ],
      },
      validateAtsAiNotes
    );
    return {
      ...report,
      recommendations: Array.from(new Set([...report.recommendations, ...data.recommendations])).slice(0, 10),
      aiRecommendations: data.recommendations,
      keywordNotes: data.keywordNotes,
      aiEnriched: true,
    };
  } catch (err) {
    console.error("ATS AI enrichment failed:", err instanceof Error ? err.message : "unknown");
    return report;
  }
}
