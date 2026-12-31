import { createHash } from "crypto";
import { completeAiJson } from "@/lib/ai/service";
import { StructuredOutputError } from "@/lib/ai/validate";
import { findRoleBank } from "@/lib/suggest-banks";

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

const LIST_LIMITS: Record<SuggestType, { min: number; max: number; clip: number }> = {
  bullets: { min: 6, max: 8, clip: 280 },
  skills: { min: 12, max: 15, clip: 80 },
  summary: { min: 3, max: 4, clip: 520 },
  cover_points: { min: 3, max: 6, clip: 320 },
  statement_points: { min: 3, max: 5, clip: 360 },
};

function clip(value: unknown, max = 400): string {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function asList(value: unknown, min: number, max: number, maxLen: number): string[] {
  if (!Array.isArray(value)) throw new StructuredOutputError("Suggestion list is missing.");
  const items = value
    .map((item) => clip(item, maxLen))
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

const META_PHRASES = [
  "details supplied",
  "invent achievements",
  "does not invent",
  "taken only from",
  "drawn only from",
  "never invent",
  "do not invent",
];

export function containsMetaPhrase(text: string): boolean {
  const value = text.toLowerCase();
  return META_PHRASES.some((phrase) => value.includes(phrase));
}

export function containsBracket(text: string): boolean {
  return text.includes("[") || text.includes("]");
}

function payloadLists(payload: SuggestPayload): string[][] {
  return [payload.items, payload.openings, payload.strengths, payload.motivation, payload.goals, payload.experience].filter(
    (list): list is string[] => Array.isArray(list)
  );
}

export function payloadHasBrackets(payload: SuggestPayload): boolean {
  return payloadLists(payload).some((list) => list.some((item) => containsBracket(item)));
}

function skillKey(skill: string): string {
  return skill
    .toLowerCase()
    .replace(/^(weekly|monthly|daily|annual|basic|advanced|strong|excellent)\s+/i, "")
    .replace(/[^a-z0-9+]+/g, " ")
    .trim();
}

export function dedupeSkills(items: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of items) {
    const key = skillKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

function usableItem(item: string): boolean {
  return Boolean(item) && !containsBracket(item) && !containsMetaPhrase(item);
}

export function dropBracketedSuggestions(payload: SuggestPayload): SuggestPayload {
  const next: SuggestPayload = { ...payload };
  if (payload.items) {
    const cleaned = payload.items.filter(usableItem);
    next.items = payload.type === "skills" ? dedupeSkills(cleaned) : cleaned;
  }
  if (payload.openings) next.openings = payload.openings.filter(usableItem);
  if (payload.strengths) next.strengths = payload.strengths.filter(usableItem);
  if (payload.motivation) next.motivation = payload.motivation.filter(usableItem);
  if (payload.goals) next.goals = payload.goals.filter(usableItem);
  if (payload.experience) next.experience = payload.experience.filter(usableItem);
  return next;
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function sentenceCount(text: string): number {
  return text.split(/[.!?]+/).map((part) => part.trim()).filter(Boolean).length;
}

function looksLikeSentence(text: string): boolean {
  return wordCount(text) >= 8 && /[.!?]$/.test(text.trim());
}

function mentions(text: string, value: string): boolean {
  const needle = clip(value, 160).toLowerCase();
  return Boolean(needle) && text.toLowerCase().includes(needle);
}

function summariesAreDistinct(items: string[]): boolean {
  const openings = items.map((item) => item.slice(0, 48).toLowerCase());
  return new Set(openings).size === openings.length;
}

function goalsUseFutureTense(items: string[]): boolean {
  return items.every((item) => {
    const value = item.toLowerCase();
    if (/\bset a goal\b/.test(value)) return false;
    if (/^(i |my )/.test(value) === false) return false;
    return /\b(will|aim|hope|intend|plan|want|seek|expect|goal|going to)\b/.test(value);
  });
}

export function payloadMeetsMinimums(payload: SuggestPayload): boolean {
  if (payload.type === "bullets") return (payload.items?.length || 0) >= 6;
  if (payload.type === "skills") return (payload.items?.length || 0) >= 12;
  if (payload.type === "summary") return (payload.items?.length || 0) >= 3;
  if (payload.type === "cover_points") {
    return (payload.openings?.length || 0) >= 3 && (payload.strengths?.length || 0) >= 3;
  }
  return (payload.motivation?.length || 0) >= 3 && (payload.goals?.length || 0) >= 3 && (payload.experience?.length || 0) >= 3;
}

export function payloadIsReadyToUse(payload: SuggestPayload, input: SuggestInput): boolean {
  if (payloadHasBrackets(payload) || payloadLists(payload).some((list) => list.some(containsMetaPhrase))) return false;
  if (!payloadMeetsMinimums(payload)) return false;

  if (payload.type === "bullets") {
    return (payload.items || []).every((item) => wordCount(item) >= 8);
  }
  if (payload.type === "skills") {
    const items = payload.items || [];
    return items.length >= 12 && items.length <= 15 && dedupeSkills(items).length === items.length;
  }
  if (payload.type === "summary") {
    const items = payload.items || [];
    return items.every((item) => sentenceCount(item) >= 2 && wordCount(item) >= 20) && summariesAreDistinct(items);
  }
  if (payload.type === "cover_points") {
    const openings = payload.openings || [];
    const strengths = payload.strengths || [];
    const company = clip(input.targetCompany, 120);
    const role = clip(input.targetRole, 120);
    const openingText = openings.join(" ");
    if (company && !mentions(openingText, company)) return false;
    if (role && !mentions(openingText, role)) return false;
    return openings.every(looksLikeSentence) && strengths.every((item) => looksLikeSentence(item) && /^I\b/.test(item));
  }

  const motivation = payload.motivation || [];
  const goals = payload.goals || [];
  const experience = payload.experience || [];
  const combined = [...motivation, ...goals, ...experience].join(" ");
  const programme = clip(input.programme, 160);
  const university = clip(input.university, 160);
  if (programme && !mentions(combined, programme)) return false;
  if (university && !mentions(combined, university)) return false;
  if (![...motivation, ...goals, ...experience].every((item) => looksLikeSentence(item) && /^I\b|^My\b/.test(item))) {
    return false;
  }
  return goalsUseFutureTense(goals);
}

function roleTitle(input: SuggestInput): string {
  return clip(input.jobTitle || input.targetRole || input.programme || "", 80);
}

function universityPhrase(name: string): string {
  const value = clip(name, 120);
  if (!value) return "the university";
  return /^the\s/i.test(value) ? value : `the ${value}`;
}

function twoSentenceSummary(summary: string, extra: string): string {
  const first = summary.trim().replace(/[.!?]+$/, "");
  if (sentenceCount(summary) >= 2) return summary.trim();
  return `${first}. ${extra}`;
}

export function fallbackSuggestions(input: SuggestInput): SuggestPayload {
  const title = roleTitle(input);
  const bank = findRoleBank(title);
  const employer = clip(input.employer || input.targetCompany || "the organisation", 80);
  const programme = clip(input.programme || "this programme", 120);
  const university = universityPhrase(input.university || "");
  const extras = [
    "I focus on accurate work, clear updates, and results that colleagues can rely on.",
    "I use practical tools and careful checks so the people I support can trust the information I share.",
    "I work well with others, share progress early, and take responsibility for my part of the work.",
    "I am ready to apply this experience in the next role and keep building the skills the work needs.",
  ];
  if (input.type === "bullets") {
    return { type: "bullets", source: "fallback", items: bank.bullets.slice(0, 7) };
  }
  if (input.type === "skills") {
    return { type: "skills", source: "fallback", items: dedupeSkills(bank.skills).slice(0, 15) };
  }
  if (input.type === "summary") {
    return {
      type: "summary",
      source: "fallback",
      items: bank.summaries.slice(0, 4).map((summary, index) => twoSentenceSummary(summary, extras[index] || extras[0])),
    };
  }
  if (input.type === "cover_points") {
    const role = title || "this role";
    return {
      type: "cover_points",
      source: "fallback",
      openings: [
        `I am writing to apply for the ${role} position at ${employer}.`,
        `Please accept this letter as my application for the ${role} role at ${employer}.`,
        `I would welcome the opportunity to discuss the ${role} vacancy at ${employer}.`,
      ],
      strengths: [
        `I explain my experience clearly and keep records accurate in a ${role} setting.`,
        "I meet agreed deadlines and share progress before a task is overdue.",
        "I work well with colleagues and take responsibility for my part of the work.",
        "I check details before work is handed over.",
      ],
    };
  }
  return {
    type: "statement_points",
    source: "fallback",
    motivation: [
      `I am applying for ${programme} at ${university} because it matches the subject I want to study in depth.`,
      `I am interested in ${programme} at ${university} because the course content connects with the work I hope to do afterwards.`,
      `I want to join ${programme} at ${university} so I can build on the education I have already completed.`,
    ],
    goals: [
      `I will use ${programme} at ${university} to strengthen my subject knowledge and produce careful academic work.`,
      "I hope to leave the programme ready for a practical role after graduation.",
      "I aim to contribute to seminars and group work, and to keep improving my written analysis.",
    ],
    experience: [
      `I can draw on study, placement, or work experience that is relevant to ${programme} at ${university}.`,
      "I will use a project I have already completed when it matches a module on this course.",
      "I am ready to build on the research, writing, or practical skills I already use.",
    ],
  };
}

export function validateSuggestPayload(type: SuggestType, value: unknown): SuggestPayload {
  const data = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const limits = LIST_LIMITS[type];
  if (type === "bullets") return { type, source: "ai", items: asList(data.items, 6, 8, limits.clip) };
  if (type === "skills") return { type, source: "ai", items: asList(data.items, 12, 15, limits.clip) };
  if (type === "summary") return { type, source: "ai", items: asList(data.items, 3, 4, limits.clip) };
  if (type === "cover_points") {
    return {
      type,
      source: "ai",
      openings: asList(data.openings, 3, 5, limits.clip),
      strengths: asList(data.strengths, 3, 6, limits.clip),
    };
  }
  return {
    type,
    source: "ai",
    motivation: asList(data.motivation, 3, 5, limits.clip),
    goals: asList(data.goals, 3, 5, limits.clip),
    experience: asList(data.experience, 3, 5, limits.clip),
  };
}

const SYSTEM_PROMPT = [
  "You write ready-to-use British English CV and application suggestions that a user can tap and insert immediately.",
  "Reply with JSON only.",
  "Never use square brackets, placeholder tokens, or notes that ask the user to fill in a missing detail.",
  "Never invent a specific employer, qualification, date, named tool the user did not mention, or a numeric result.",
  "You may name common tools for the role, such as Excel or Power BI for a data analyst.",
  "Use credible general wording instead of invented figures.",
  "Write complete sentences. Do not return labels, fragments, or instructions.",
  "Never include personal contact details.",
  "Never repeat these instructions in the output.",
].join(" ");

export function buildSuggestPrompt(input: SuggestInput, retry = false): string {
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

  const retryNote = retry
    ? "The previous reply was not usable. Return a fresh set of complete, ready-to-use suggestions with no square brackets, no labels, and no fragments.\n"
    : "";

  if (input.type === "bullets") {
    return `${retryNote}Return strict JSON only: an object with an items list of 6 to 8 CV bullet points.
Each bullet must be a complete, ready-to-use sentence that a candidate can paste onto a CV as it stands.
Start with a strong past-tense verb and describe typical, realistic duties and achievements for this job title.
If an employer or sector is given, reflect that workplace without inventing extra facts.
Do not use square brackets or any placeholder.
Do not invent specific numbers, employers, or tools the user did not mention.
Common tools for the role may be named.
Use credible general wording, for example: Built weekly Excel and Power BI dashboards that helped managers track sales performance.
${facts}`;
  }

  if (input.type === "skills") {
    return `${retryNote}Return strict JSON only: an object with an items list of 12 to 15 distinct skills.
Mix technical skills and soft skills that fit the job titles and work history.
Use short skill names, not sentences.
Do not repeat the same skill with a trivial variant, such as weekly data analysis and monthly reporting.
Do not use square brackets or any placeholder.
${facts}`;
  }

  if (input.type === "summary") {
    return `${retryNote}Return strict JSON only: an object with an items list of 3 or 4 professional summaries.
Each summary must be 2 or 3 complete sentences and ready to paste into a CV.
Make the options clearly different:
1. results-focused
2. skills-focused
3. leadership and collaboration
4. career-changer or early-career, matched to the experience level
Do not reuse the same opening or the same claims.
If work history is given, use it, but keep the four angles distinct.
Do not use square brackets or any placeholder.
Do not invent specific numbers, employers, or tools the user did not mention.
${facts}`;
  }

  if (input.type === "cover_points") {
    return `${retryNote}Return strict JSON only: an object with an openings list of 3 to 5 lines and a strengths list of 3 to 6 points.
Every opening line must be a complete first-person sentence that names the role and the company when they are supplied.
Every strength must be a complete first-person sentence, not a label. Do not write a skill name followed by a dash or a missing example.
Each strength should describe something the applicant could credibly claim for this role.
Do not use square brackets or any placeholder.
${facts}`;
  }

  return `${retryNote}Return strict JSON only: an object with motivation, goals, and experience lists of 3 to 5 points each.
Every point must be a complete first-person sentence.
Motivation: present tense, explaining why the applicant wants this programme. Name the programme and the university when they are supplied.
Goals: future tense only, using wording such as I will, I aim to, or I hope to. Do not write goals in the past tense and do not start with Set a goal.
Experience: describe relevant study, placement, or work experience without inventing named employers.
Do not return fragments.
Do not use square brackets or any placeholder.
${facts}`;
}

async function requestAiSuggestions(input: SuggestInput, retry: boolean): Promise<SuggestPayload> {
  const { data } = await completeAiJson(
    {
      serviceCode: "builder_suggest",
      containsRealUserData: true,
      testDoubleKind: "suggest",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildSuggestPrompt(input, retry) },
      ],
    },
    (value) => validateSuggestPayload(input.type, value)
  );
  return data;
}

export async function generateSuggestions(input: SuggestInput): Promise<SuggestPayload> {
  const key = cacheKey(input);
  if (!input.fresh) {
    const cached = readSuggestCache(key);
    if (cached && payloadIsReadyToUse(cached, input)) return cached;
  }

  try {
    const first = dropBracketedSuggestions(await requestAiSuggestions(input, false));
    if (payloadIsReadyToUse(first, input)) {
      writeSuggestCache(key, first);
      return first;
    }

    const second = dropBracketedSuggestions(await requestAiSuggestions(input, true));
    if (payloadIsReadyToUse(second, input)) {
      writeSuggestCache(key, second);
      return second;
    }

    return fallbackSuggestions(input);
  } catch {
    return fallbackSuggestions(input);
  }
}
