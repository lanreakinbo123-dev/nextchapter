import { createHash } from "crypto";
import { completeAiJson } from "@/lib/ai/service";
import { StructuredOutputError } from "@/lib/ai/validate";

export const SUGGEST_TYPES = ["bullets", "skills", "summary", "cover_points", "statement_points"] as const;
export type SuggestType = (typeof SUGGEST_TYPES)[number];

export type SuggestInput = {
  type: SuggestType;
  jobTitle?: string;
  employer?: string;
  experienceLevel?: string;
  workHistory?: string;
  targetRole?: string;
  targetCompany?: string;
  programme?: string;
  university?: string;
  background?: string;
  fresh?: boolean;
};

export type SuggestPayload = {
  type: SuggestType;
  source: "ai" | "fallback" | "cache";
  items?: string[];
  openings?: string[];
  strengths?: string[];
  motivation?: string[];
  goals?: string[];
  experience?: string[];
};

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { expiresAt: number; payload: SuggestPayload }>();

function clip(value: unknown, max = 400): string {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function asList(value: unknown, min: number, max: number): string[] {
  if (!Array.isArray(value)) throw new StructuredOutputError("Suggestion list is missing.");
  const items = value
    .map((item) => clip(item, 280))
    .filter(Boolean)
    .slice(0, max);
  if (items.length < min) throw new StructuredOutputError("Suggestion list is too short.");
  return items;
}

export function isSuggestType(value: unknown): value is SuggestType {
  return SUGGEST_TYPES.includes(value as SuggestType);
}

export function cacheKey(input: SuggestInput): string {
  const stable = {
    type: input.type,
    jobTitle: clip(input.jobTitle, 120),
    employer: clip(input.employer, 120),
    experienceLevel: clip(input.experienceLevel, 40),
    workHistory: clip(input.workHistory, 2000),
    targetRole: clip(input.targetRole, 120),
    targetCompany: clip(input.targetCompany, 120),
    programme: clip(input.programme, 160),
    university: clip(input.university, 160),
    background: clip(input.background, 2000),
  };
  return createHash("sha256").update(JSON.stringify(stable)).digest("hex");
}

export function readSuggestCache(key: string): SuggestPayload | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return { ...hit.payload, source: "cache" };
}

export function writeSuggestCache(key: string, payload: SuggestPayload): void {
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload: { ...payload, source: "ai" } });
}

export function fallbackSuggestions(input: SuggestInput): SuggestPayload {
  const role = clip(input.jobTitle || input.targetRole || input.programme || "the advertised role", 80) || "the advertised role";
  const employer = clip(input.employer || input.targetCompany || input.university || "the organisation", 80);
  if (input.type === "bullets") {
    return {
      type: "bullets",
      source: "fallback",
      items: [
        `Carried out day-to-day duties for ${role} accurately and on time.`,
        `Supported colleagues at ${employer} with clear written updates.`,
        `Kept records organised so work could be checked later.`,
        `Helped improve a routine task using only methods you actually used.`,
        `Worked with a team to finish assigned tasks by the agreed deadline.`,
        `Explained progress to a supervisor in plain language.`,
        `Handled customer, student, or stakeholder questions politely.`,
      ],
    };
  }
  if (input.type === "skills") {
    return {
      type: "skills",
      source: "fallback",
      items: [
        "Communication",
        "Teamwork",
        "Time management",
        "Microsoft Excel",
        "Microsoft Word",
        "Report writing",
        "Problem solving",
        "Customer service",
        "Attention to detail",
        "Organisation",
        "Stakeholder updates",
        "Record keeping",
        "Adaptability",
      ],
    };
  }
  if (input.type === "summary") {
    return {
      type: "summary",
      source: "fallback",
      items: [
        `Professional with practical experience in ${role}, drawn only from the roles already entered. Careful, reliable, and ready to contribute from the first week.`,
        `Organised applicant for ${role} who explains work clearly and follows through on assigned tasks. Seeking a role where real experience can be used well.`,
        `Detail-focused applicant for ${role} with a record of supporting a team and keeping work on schedule. Comfortable learning the tools a new employer already uses.`,
        `Professional applicant for ${role} who uses evidence from real work, study, or service rather than invented achievements.`,
      ],
    };
  }
  if (input.type === "cover_points") {
    return {
      type: "cover_points",
      source: "fallback",
      openings: [
        `I am writing to apply for ${role} at ${employer}.`,
        `Please accept this letter as my application for ${role}.`,
        `I would like to be considered for ${role} at ${employer}.`,
      ],
      strengths: [
        "I use only experience I actually have, and I can explain it clearly.",
        "I keep records accurate and share updates on time.",
        "I work well with a team and take responsibility for my part of the work.",
        "I learn a new process carefully and ask questions when something is unclear.",
      ],
    };
  }
  return {
    type: "statement_points",
    source: "fallback",
    motivation: [
      `I want to study ${role} because it matches the work I already care about.`,
      `This programme is the next step after the education and experience I have already completed.`,
      `I am applying because the course content fits the problems I want to work on.`,
    ],
    goals: [
      "I want to build stronger subject knowledge and use it in real work after the programme.",
      "I hope to contribute to a team and keep developing practical skills.",
      "My goal is to finish the programme with evidence of careful, honest work.",
    ],
    experience: [
      "I will describe only study, work, or service experience that I actually completed.",
      "Where a module matches a real project or placement, I will give that example.",
      "If a required skill is still developing, I will say so rather than invent a result.",
    ],
  };
}

export function validateSuggestPayload(type: SuggestType, value: unknown): SuggestPayload {
  const data = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  if (type === "bullets") return { type, source: "ai", items: asList(data.items, 6, 8) };
  if (type === "skills") return { type, source: "ai", items: asList(data.items, 12, 15) };
  if (type === "summary") return { type, source: "ai", items: asList(data.items, 3, 4) };
  if (type === "cover_points") {
    return {
      type,
      source: "ai",
      openings: asList(data.openings, 3, 5),
      strengths: asList(data.strengths, 3, 6),
    };
  }
  return {
    type,
    source: "ai",
    motivation: asList(data.motivation, 3, 5),
    goals: asList(data.goals, 3, 5),
    experience: asList(data.experience, 3, 5),
  };
}

function promptFor(input: SuggestInput): string {
  const facts = [
    `Suggestion type: ${input.type}`,
    input.jobTitle ? `Job title: ${clip(input.jobTitle, 120)}` : "",
    input.employer ? `Employer: ${clip(input.employer, 120)}` : "",
    input.experienceLevel ? `Experience level: ${clip(input.experienceLevel, 40)}` : "",
    input.workHistory ? `Work history:\n${clip(input.workHistory, 2000)}` : "",
    input.targetRole ? `Target role: ${clip(input.targetRole, 120)}` : "",
    input.targetCompany ? `Company: ${clip(input.targetCompany, 120)}` : "",
    input.programme ? `Programme: ${clip(input.programme, 160)}` : "",
    input.university ? `University: ${clip(input.university, 160)}` : "",
    input.background ? `Background:\n${clip(input.background, 2000)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const shape =
    input.type === "bullets"
      ? '{"items":["..."]} with 6 to 8 achievement-style bullet points'
      : input.type === "skills"
        ? '{"items":["..."]} with 12 to 15 skill names'
        : input.type === "summary"
          ? '{"items":["..."]} with 3 or 4 different professional summaries'
          : input.type === "cover_points"
            ? '{"openings":["..."],"strengths":["..."]} with 3 to 5 opening lines and 3 to 6 key strengths'
            : '{"motivation":["..."],"goals":["..."],"experience":["..."]} with 3 to 5 points in each list';

  return `Return strict JSON only, shaped as ${shape}.
Use British English.
Use only facts supplied below. Do not invent employers, qualifications, numbers, or results.
If a result is unknown, write the point without a made-up figure.
${facts}`;
}

export async function generateSuggestions(input: SuggestInput): Promise<SuggestPayload> {
  const key = cacheKey(input);
  if (!input.fresh) {
    const cached = readSuggestCache(key);
    if (cached) return cached;
  }

  try {
    const { data } = await completeAiJson(
      {
        serviceCode: "builder_suggest",
        containsRealUserData: true,
        testDoubleKind: "suggest",
        messages: [
          {
            role: "system",
            content:
              "You write short CV and application suggestions. Reply with JSON only. Never invent facts. Never include personal contact details.",
          },
          { role: "user", content: promptFor(input) },
        ],
      },
      (value) => validateSuggestPayload(input.type, value)
    );
    writeSuggestCache(key, data);
    return data;
  } catch {
    return fallbackSuggestions(input);
  }
}
