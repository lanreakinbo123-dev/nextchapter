import { createHash } from "crypto";
import { completeAiJson } from "@/lib/ai/service";
import { delimitUntrusted } from "@/lib/ai/prompt-guard";
import { validateJdMatchAiNotes } from "@/lib/ai/validate";
import { SERVICE_CODES } from "@/lib/config";
import { JD_MATCHER_DISCLAIMER, JD_MATCHER_REGEN_POLICY } from "@/lib/jd-matcher-copy";

export { JD_MATCHER_DISCLAIMER, JD_MATCHER_REGEN_POLICY };

export type JdMatchReport = {
  score: number;
  matchingSkills: string[];
  matchingQualifications: string[];
  missingKeywords: string[];
  missingExperience: string[];
  recommendations: string[];
  aiRecommendations: string[];
  improvementNotes: string[];
  aiEnriched: boolean;
  disclaimer: string;
  regenerationPolicy: string;
};

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "were", "have", "has",
  "will", "our", "their", "they", "job", "role", "work", "able", "using", "into", "about", "such", "than",
  "then", "them", "who", "what", "when", "where", "which", "while", "also", "any", "all", "can", "may",
]);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeMatchText(value: string): string {
  return (value || "").replace(/\s+/g, " ").trim().toLowerCase();
}

export function hashMatchInput(value: string): string {
  return createHash("sha256").update(normalizeMatchText(value)).digest("hex");
}

function tokens(value: string): string[] {
  return normalizeMatchText(value)
    .split(/[^a-z0-9+#.]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

function extractQualifications(text: string): string[] {
  const matches = text.match(/\b(b\.?sc|b\.?a|hnd|msc|mba|phd|nysc|degree|diploma|certificate|certification)\b/gi) || [];
  return unique(matches.map((item) => item.replace(/\./g, "").toUpperCase()));
}

export function analyseJdMatch(cvText: string, jobDescription: string): JdMatchReport {
  const cvTokens = unique(tokens(cvText));
  const jdTokens = unique(tokens(jobDescription));
  const cvSet = new Set(cvTokens);
  const matchingSkills = jdTokens.filter((token) => cvSet.has(token)).slice(0, 18);
  const missingKeywords = jdTokens.filter((token) => !cvSet.has(token)).slice(0, 18);
  const cvQuals = extractQualifications(cvText);
  const jdQuals = extractQualifications(jobDescription);
  const matchingQualifications = jdQuals.filter((item) => cvQuals.includes(item));
  const missingQualifications = jdQuals.filter((item) => !cvQuals.includes(item));

  const overlap = jdTokens.length ? matchingSkills.length / Math.min(jdTokens.length, 40) : 0;
  let score = Math.round(35 + overlap * 55);
  if (matchingQualifications.length) score += 6;
  if (missingQualifications.length) score -= 6;
  if ((cvText || "").trim().length < 200) score -= 10;
  score = clamp(score, 8, 96);

  const missingExperience = [
    ...missingQualifications.map((item) => `The job description mentions ${item}, which is not clearly shown on the CV.`),
    ...missingKeywords.slice(0, 5).map((item) => `The job description uses “${item}”, which does not appear on the CV.`),
  ];

  const recommendations = [
    matchingSkills.length
      ? `Keep the matching skills visible: ${matchingSkills.slice(0, 6).join(", ")}.`
      : "Add a skills section that uses wording from the job description only where it matches your real experience.",
    missingKeywords.length
      ? `Review these job-description keywords and add any that honestly describe your experience: ${missingKeywords.slice(0, 8).join(", ")}.`
      : "Your CV already covers many of the job description keywords. Keep those terms in standard headings.",
    "Do not invent employers, qualifications, or achievements to raise the score. Use only facts you can defend in an interview.",
  ];

  return {
    score,
    matchingSkills,
    matchingQualifications,
    missingKeywords,
    missingExperience,
    recommendations,
    aiRecommendations: [],
    improvementNotes: [],
    aiEnriched: false,
    disclaimer: JD_MATCHER_DISCLAIMER,
    regenerationPolicy: JD_MATCHER_REGEN_POLICY,
  };
}

export async function enrichJdMatch(report: JdMatchReport, cvText: string, jobDescription: string): Promise<JdMatchReport> {
  try {
    const { data } = await completeAiJson(
      {
        serviceCode: SERVICE_CODES.jdMatcher,
        containsRealUserData: true,
        testDoubleKind: "matcher",
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You compare a candidate CV with a job description. Return JSON with keys recommendations (string array), missingExperience (string array), and improvementNotes (string array). Use only evidence in the CV. Do not invent experience. Do not guarantee an interview or job.",
          },
          {
            role: "user",
            content: [
              `Current estimated compatibility score: ${report.score}`,
              delimitUntrusted("CV_TEXT", cvText, 8000),
              delimitUntrusted("JOB_DESCRIPTION", jobDescription, 8000),
            ].join("\n"),
          },
        ],
      },
      validateJdMatchAiNotes
    );
    return {
      ...report,
      recommendations: unique([...report.recommendations, ...data.recommendations]).slice(0, 10),
      missingExperience: unique([...report.missingExperience, ...data.missingExperience]).slice(0, 10),
      aiRecommendations: data.recommendations,
      improvementNotes: data.improvementNotes,
      aiEnriched: true,
    };
  } catch (err) {
    console.error("JD matcher AI enrichment failed:", err instanceof Error ? err.message : "unknown");
    return report;
  }
}

export function jdMatchReportToText(report: JdMatchReport, meta: { reference: string; email: string }): string {
  return [
    "JOB DESCRIPTION CV MATCHING REPORT",
    `Reference: ${meta.reference}`,
    `Account: ${meta.email}`,
    `Estimated compatibility score: ${report.score}/100`,
    "",
    report.disclaimer,
    report.regenerationPolicy,
    "",
    "MATCHING SKILLS",
    ...(report.matchingSkills.length ? report.matchingSkills.map((item) => `• ${item}`) : ["• No overlapping skills were detected."]),
    "",
    "MATCHING QUALIFICATIONS",
    ...(report.matchingQualifications.length
      ? report.matchingQualifications.map((item) => `• ${item}`)
      : ["• No shared qualification keywords were detected."]),
    "",
    "MISSING KEYWORDS",
    ...(report.missingKeywords.length ? report.missingKeywords.map((item) => `• ${item}`) : ["• No major missing keywords were detected."]),
    "",
    "MISSING EXPERIENCE",
    ...(report.missingExperience.length ? report.missingExperience.map((item) => `• ${item}`) : ["• No major missing experience items were flagged."]),
    "",
    "CV IMPROVEMENT RECOMMENDATIONS",
    ...report.recommendations.map((item) => `• ${item}`),
    "",
    "NEXT STEP",
    "Use the Next Chapter CV Builder to create a CV tailored to this vacancy, using only your real experience.",
  ].join("\n");
}
