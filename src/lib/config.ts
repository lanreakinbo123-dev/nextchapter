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
  return (process.env.OPENAI_MODEL || "gpt-4o-mini").trim() || "gpt-4o-mini";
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

export const SERVICE_CODES = {
  atsChecker: "ats_cv_checker",
  interviewPrep: "interview_preparation",
  weekly: "weekly",
  monthly: "monthly",
} as const;

export const DEFAULT_SERVICE_SETTINGS = {
  ats_rate_limit: 8,
  interview_rate_limit: 8,
  interview_regen_limit: 5,
  upload_max_bytes: 5 * 1024 * 1024,
  feature_freeai: 0,
  feature_ats_checker: 1,
  feature_interview_prep: 1,
} as const;
