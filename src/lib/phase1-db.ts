import { pool } from "@/db";
import { DEFAULT_SERVICE_SETTINGS } from "@/lib/config";

let tablesReady: Promise<void> | null = null;

export function ensurePhase1Tables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = pool
      .query(`
        CREATE TABLE IF NOT EXISTS ai_requests (
          id SERIAL PRIMARY KEY,
          service_code TEXT NOT NULL,
          provider TEXT NOT NULL,
          model TEXT NOT NULL,
          success BOOLEAN NOT NULL,
          latency_ms INTEGER NOT NULL,
          prompt_tokens INTEGER,
          completion_tokens INTEGER,
          total_tokens INTEGER,
          estimated_cost_usd NUMERIC(12, 6),
          error_code TEXT,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ai_requests_created_idx ON ai_requests (created_at DESC);

        CREATE TABLE IF NOT EXISTS usage_limits (
          id SERIAL PRIMARY KEY,
          bucket_key TEXT NOT NULL,
          service_code TEXT NOT NULL,
          window_start TIMESTAMP NOT NULL,
          hit_count INTEGER NOT NULL DEFAULT 0,
          UNIQUE (bucket_key, service_code, window_start)
        );

        CREATE TABLE IF NOT EXISTS service_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TIMESTAMP DEFAULT NOW() NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ats_reports (
          id SERIAL PRIMARY KEY,
          visitor_id TEXT,
          email TEXT,
          score INTEGER NOT NULL,
          report_json TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL
        );

        CREATE TABLE IF NOT EXISTS interview_packs (
          id SERIAL PRIMARY KEY,
          visitor_id TEXT,
          job_title TEXT NOT NULL,
          pack_json TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
      `)
      .then(async () => {
        for (const [key, value] of Object.entries(DEFAULT_SERVICE_SETTINGS)) {
          await pool.query(
            `INSERT INTO service_settings (key, value)
             VALUES ($1, $2)
             ON CONFLICT (key) DO NOTHING`,
            [key, String(value)]
          );
        }
      })
      .catch((err) => {
        tablesReady = null;
        throw err;
      });
  }
  return tablesReady;
}

export async function readServiceSetting(key: string, fallback: string): Promise<string> {
  try {
    await ensurePhase1Tables();
    const result = await pool.query(`SELECT value FROM service_settings WHERE key = $1`, [key]);
    const value = result.rows[0]?.value;
    return typeof value === "string" && value.trim() ? value : fallback;
  } catch {
    return fallback;
  }
}

export async function readServiceSettingInt(key: string, fallback: number): Promise<number> {
  const raw = await readServiceSetting(key, String(fallback));
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
