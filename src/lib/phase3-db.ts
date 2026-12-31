import { pool } from "@/db";
import { DEFAULT_SERVICE_SETTINGS, supportingStatementEnvOverride } from "@/lib/config";
import { ensurePhase2Tables } from "@/lib/phase2-db";
import { readServiceSetting } from "@/lib/phase1-db";

let tablesReady: Promise<void> | null = null;

export function ensurePhase3Tables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = ensurePhase2Tables()
      .then(() =>
        pool.query(`
        CREATE TABLE IF NOT EXISTS supporting_statements (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL,
          title TEXT NOT NULL,
          job_title TEXT NOT NULL,
          organisation TEXT,
          template TEXT,
          content TEXT NOT NULL,
          payload TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL,
          updated_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS supporting_statements_email_idx
          ON supporting_statements (email, updated_at DESC);
      `)
      )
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

export async function isSupportingStatementEnabled(): Promise<boolean> {
  const env = supportingStatementEnvOverride();
  if (env !== null) return env;
  const setting = (await readServiceSetting("feature_supporting_statement", "1")).trim().toLowerCase();
  return setting !== "0" && setting !== "false" && setting !== "no" && setting !== "off";
}
