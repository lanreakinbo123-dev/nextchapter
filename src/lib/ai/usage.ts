import { pool } from "@/db";
import { ensurePhase1Tables } from "@/lib/phase1-db";

export type AiUsageRecord = {
  serviceCode: string;
  provider: string;
  model: string;
  success: boolean;
  latencyMs: number;
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
  estimatedCostUsd?: number | null;
  errorCode?: string | null;
};

const OPENAI_MINI_INPUT_PER_MILLION = 0.15;
const OPENAI_MINI_OUTPUT_PER_MILLION = 0.6;

export function estimateOpenAiCostUsd(model: string, promptTokens = 0, completionTokens = 0): number {
  if (!model.includes("gpt-4o-mini")) return 0;
  return (promptTokens * OPENAI_MINI_INPUT_PER_MILLION + completionTokens * OPENAI_MINI_OUTPUT_PER_MILLION) / 1_000_000;
}

export async function logAiUsage(record: AiUsageRecord): Promise<void> {
  try {
    await ensurePhase1Tables();
    await pool.query(
      `INSERT INTO ai_requests (
         service_code, provider, model, success, latency_ms,
         prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd, error_code
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        record.serviceCode,
        record.provider,
        record.model,
        record.success,
        record.latencyMs,
        record.promptTokens ?? null,
        record.completionTokens ?? null,
        record.totalTokens ?? null,
        record.estimatedCostUsd ?? null,
        record.errorCode ?? null,
      ]
    );
  } catch (err) {
    console.warn("Could not log AI usage:", err instanceof Error ? err.message : "unknown");
  }
}
