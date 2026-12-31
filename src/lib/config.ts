export type AiProviderId = "openai" | "freeai";

function envFlag(name: string, defaultValue = false): boolean {
  const raw = (process.env[name] || "").trim().toLowerCase();
  if (!raw) return defaultValue;
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on";
}

function envInt(name: string, fallback: number): number {
  const parsed = Number.parseInt((process.env[name] || "").trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getAiProviderId(): AiProviderId {
  const value = (process.env.AI_PROVIDER || "openai").trim().toLowerCase();
  return value === "freeai" ? "freeai" : "openai";
}

export function isFreeAiEnabled(): boolean {
  return envFlag("FEATURE_FREEAI", false);
}

export function isAiTestDoubleEnabled(): boolean {
  return envFlag("AI_TEST_DOUBLE", false);
}

export function getOpenAiModel(): string {
  return (process.env.OPENAI_MODEL || "gpt-6-luna").trim() || "gpt-6-luna";
}

export function getOpenAiBaseUrl(): string {
  return (process.env.OPENAI_API_BASE || "https://api.openai.com/v1").replace(/\/$/, "");
}

/** GPT-5+, GPT-6+, and o-series reasoning models reject custom sampling params. */
export function isReasoningModel(model: string): boolean {
  const name = (model || "").trim().toLowerCase();
  if (!name) return false;
  if (/(^|[^a-z0-9])o[1-9]/.test(name) || /^o[1-9]/.test(name)) return true;
  const gpt = name.match(/gpt-(\d+)/);
  return Boolean(gpt && Number(gpt[1]) >= 5);
}

export function getFreeAiModel(): string {
  return (process.env.FREEAI_MODEL || "auto").trim() || "auto";
}

export function getFreeAiBaseUrl(): string {
  return (process.env.FREEAI_API_BASE || "https://www.freeai.com/api/v1").replace(/\/$/, "");
}

export function getAiTimeoutMs(): number {
  return envInt("AI_TIMEOUT_MS", 20_000);
}

export function getAiMaxRetries(): number {
  return envInt("AI_MAX_RETRIES", 2);
}

export function getUploadMaxBytes(): number {
  return envInt("UPLOAD_MAX_BYTES", 5 * 1024 * 1024);
}

export function getAtsRateLimit(): { limit: number; windowMs: number } {
  return {
    limit: envInt("ATS_RATE_LIMIT", 8),
    windowMs: envInt("ATS_RATE_WINDOW_MS", 60 * 60 * 1000),
  };
}

export function getInterviewRateLimit(): { limit: number; windowMs: number } {
  return {
    limit: envInt("INTERVIEW_RATE_LIMIT", 8),
    windowMs: envInt("INTERVIEW_RATE_WINDOW_MS", 60 * 60 * 1000),
  };
}

export function getInterviewRegenLimit(): number {
  return envInt("INTERVIEW_REGEN_LIMIT", 5);
}

/** Explicit FEATURE_JD_MATCHER override. Null means the env var is unset. */
export function jdMatcherEnvOverride(): boolean | null {
  const raw = (process.env.FEATURE_JD_MATCHER || "").trim().toLowerCase();
  if (!raw) return null;
  if (raw === "0" || raw === "false" || raw === "no" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "yes" || raw === "on") return true;
  return null;
}

export function isJdMatcherEnvEnabled(): boolean {
  return jdMatcherEnvOverride() !== false;
}

/** Explicit FEATURE_SUPPORTING_STATEMENT override. Null means the env var is unset. */
export function linkedInOptimiserEnvOverride(): boolean | null {
  const raw = (process.env.FEATURE_LINKEDIN_OPTIMISER || "").trim().toLowerCase();
  if (!raw) return null;
  if (raw === "0" || raw === "false" || raw === "no" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "yes" || raw === "on") return true;
  return null;
}

export function supportingStatementEnvOverride(): boolean | null {
  const raw = (process.env.FEATURE_SUPPORTING_STATEMENT || "").trim().toLowerCase();
  if (!raw) return null;
  if (raw === "0" || raw === "false" || raw === "no" || raw === "off") return false;
  if (raw === "1" || raw === "true" || raw === "yes" || raw === "on") return true;
  return null;
}

export const JD_MATCHER_SERVICE = {
  code: "jd_cv_matcher",
  amountKobo: 200_000,
  amountNaira: 2_000,
  label: "Job Description CV Matcher",
  maxRegenerations: 2,
  regenWindowMs: 24 * 60 * 60 * 1000,
} as const;

export const SUPPORTING_STATEMENT_SERVICE = {
  code: "supporting_statement_week",
  amountKobo: 1_000_000,
  amountNaira: 10_000,
  label: "Supporting Statement Generator",
  durationMs: 7 * 24 * 60 * 60 * 1000,
} as const;

export const LINKEDIN_OPTIMISER_SERVICE = {
  code: "linkedin_optimiser_week",
  amountKobo: 500_000,
  amountNaira: 5_000,
  label: "LinkedIn Profile Optimiser",
  durationMs: 7 * 24 * 60 * 60 * 1000,
} as const;

export const SOP_STUDENT_VISA_SERVICE = {
  code: "sop_student_visa_week",
  amountKobo: 1_000_000,
  amountNaira: 10_000,
  label: "Statement of Purpose (Student Visa)",
  durationMs: 7 * 24 * 60 * 60 * 1000,
} as const;

export const SERVICE_CODES = {
  atsChecker: "ats_cv_checker",
  interviewPrep: "interview_preparation",
  jdMatcher: "jd_cv_matcher",
  supportingStatement: "supporting_statement_week",
  linkedInOptimiser: "linkedin_optimiser_week",
  sopStudentVisa: "sop_student_visa_week",
  builderSuggest: "builder_suggest",
  weekly: "weekly",
  monthly: "monthly",
} as const;

export const DEFAULT_SERVICE_SETTINGS = {
  ats_rate_limit: 8,
  interview_rate_limit: 8,
  interview_regen_limit: 5,
  suggest_rate_limit: 40,
  upload_max_bytes: 5 * 1024 * 1024,
  feature_freeai: 0,
  feature_ats_checker: 1,
  feature_interview_prep: 1,
  feature_jd_matcher: 1,
  jd_matcher_price_naira: 2000,
  feature_supporting_statement: 1,
  supporting_statement_price_naira: 10000,
  feature_linkedin_optimiser: 1,
  linkedin_optimiser_price_naira: 5000,
} as const;
