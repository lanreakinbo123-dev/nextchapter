import { pool } from "@/db";
import { LINKEDIN_OPTIMISER_SERVICE } from "@/lib/config";
import { ensurePhase2Tables } from "@/lib/phase2-db";

export async function localServiceCodeForReference(reference: string): Promise<string> {
  const cleaned = reference.trim();
  if (!cleaned) return "";
  try {
    await ensurePhase2Tables();
    const result = await pool.query(`SELECT service_code FROM service_orders WHERE reference = $1`, [cleaned]);
    return String(result.rows[0]?.service_code || "").trim();
  } catch {
    return "";
  }
}

export async function isLinkedInOptimiserReference(reference: string): Promise<boolean> {
  return (await localServiceCodeForReference(reference)) === LINKEDIN_OPTIMISER_SERVICE.code;
}
