import { completeAiJson } from "@/lib/ai/service";
import { delimitUntrusted } from "@/lib/ai/prompt-guard";
import { validateLinkedInOptimisation, type LinkedInOptimisation } from "@/lib/ai/validate";
import { SERVICE_CODES } from "@/lib/config";

export type LinkedInOptimiserInput = {
  profileText?: string;
  experience?: string;
  cvText?: string;
};

export function missingLinkedInOptimiserFields(input: LinkedInOptimiserInput): string | null {
  if (!input.profileText?.trim() && !input.experience?.trim() && !input.cvText?.trim()) {
    return "Paste LinkedIn profile text, upload a CV, or enter your professional experience. Never enter a LinkedIn password.";
  }
  return null;
}

export function linkedInOptimisationToText(pack: LinkedInOptimisation): string {
  return [
    "LINKEDIN PROFILE OPTIMISATION",
    "",
    "HEADLINE",
    pack.headline,
    "",
    "ABOUT",
    pack.about,
    "",
    "EXPERIENCE",
    ...pack.experience.flatMap((item) => [`${item.role}`, item.description, ""]),
    "SKILLS",
    ...pack.skills.map((item) => `• ${item}`),
    "",
    "KEYWORDS",
    ...pack.keywords.map((item) => `• ${item}`),
    "",
    "SUGGESTED ACHIEVEMENTS",
    ...pack.achievements.map((item) => `• ${item}`),
    "",
    "RECOMMENDATIONS",
    ...pack.recommendations.map((item) => `• ${item}`),
  ].join("\n");
}

export async function generateLinkedInOptimisation(input: LinkedInOptimiserInput): Promise<LinkedInOptimisation> {
  const { data } = await completeAiJson(
    {
      serviceCode: SERVICE_CODES.linkedInOptimiser,
      containsRealUserData: true,
      testDoubleKind: "linkedin",
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "You optimise LinkedIn profiles. Return JSON with keys headline, about, experience[{role,description}], skills[], keywords[], achievements[], recommendations[]. Use only facts supplied by the user. Do not invent employers, qualifications, dates, or achievements. If a useful achievement is missing, use a placeholder such as [Add a real achievement with a true result]. Never ask for or use a LinkedIn password.",
        },
        {
          role: "user",
          content: [
            delimitUntrusted("LINKEDIN_PROFILE", input.profileText || "not supplied", 8000),
            delimitUntrusted("EXPERIENCE", input.experience || "not supplied", 8000),
            delimitUntrusted("CV_TEXT", input.cvText || "not supplied", 8000),
          ].join("\n"),
        },
      ],
    },
    validateLinkedInOptimisation
  );
  return data;
}
