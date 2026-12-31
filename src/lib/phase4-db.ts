import { pool } from "@/db";
import { DEFAULT_SERVICE_SETTINGS, linkedInOptimiserEnvOverride } from "@/lib/config";
import { ensurePhase3Tables } from "@/lib/phase3-db";
import { readServiceSetting } from "@/lib/phase1-db";

let tablesReady: Promise<void> | null = null;

export function ensurePhase4Tables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = ensurePhase3Tables()
      .then(() =>
        pool.query(`
        CREATE TABLE IF NOT EXISTS linkedin_optimisations (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          payload TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL,
          updated_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS linkedin_optimisations_email_idx
          ON linkedin_optimisations (email, updated_at DESC);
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

export async function isLinkedInOptimiserEnabled(): Promise<boolean> {
  const env = linkedInOptimiserEnvOverride();
  if (env !== null) return env;
  const setting = (await readServiceSetting("feature_linkedin_optimiser", "1")).trim().toLowerCase();
  return setting !== "0" && setting !== "false" && setting !== "no" && setting !== "off";
}
