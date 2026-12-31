import { pool } from "@/db";
import { DEFAULT_SERVICE_SETTINGS, jdMatcherEnvOverride } from "@/lib/config";
import { ensurePhase1Tables, readServiceSetting } from "@/lib/phase1-db";

let tablesReady: Promise<void> | null = null;

export function ensurePhase2Tables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = ensurePhase1Tables()
      .then(() =>
        pool.query(`
        CREATE TABLE IF NOT EXISTS service_orders (
          id SERIAL PRIMARY KEY,
          reference TEXT UNIQUE NOT NULL,
          email TEXT NOT NULL,
          service_code TEXT NOT NULL,
          amount_kobo INTEGER NOT NULL,
          amount_naira INTEGER NOT NULL,
          currency TEXT DEFAULT 'NGN' NOT NULL,
          status TEXT DEFAULT 'pending' NOT NULL,
          price_snapshot TEXT NOT NULL,
          payload TEXT NOT NULL,
          paystack_reference TEXT,
          last_error TEXT,
          analysis_count INTEGER DEFAULT 0 NOT NULL,
          paid_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL,
          updated_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS service_orders_email_idx ON service_orders (email, created_at DESC);
        CREATE UNIQUE INDEX IF NOT EXISTS service_orders_paystack_ref_idx
          ON service_orders (paystack_reference)
          WHERE paystack_reference IS NOT NULL;

        CREATE TABLE IF NOT EXISTS jd_match_reports (
          id SERIAL PRIMARY KEY,
          order_id INTEGER NOT NULL,
          email TEXT NOT NULL,
          reference TEXT NOT NULL,
          cv_hash TEXT NOT NULL,
          jd_hash TEXT NOT NULL,
          score INTEGER NOT NULL,
          report_json TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL
        );
        CREATE INDEX IF NOT EXISTS jd_match_reports_email_idx ON jd_match_reports (email, created_at DESC);
        CREATE INDEX IF NOT EXISTS jd_match_reports_reference_idx ON jd_match_reports (reference, created_at DESC);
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

export async function isJdMatcherEnabled(): Promise<boolean> {
  const env = jdMatcherEnvOverride();
  if (env !== null) return env;
  const setting = (await readServiceSetting("feature_jd_matcher", "1")).trim().toLowerCase();
  return setting !== "0" && setting !== "false" && setting !== "no" && setting !== "off";
}
