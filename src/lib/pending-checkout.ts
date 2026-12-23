import { sql } from "drizzle-orm";
import { db, pool } from "@/db";
import { pendingCheckouts } from "@/db/schema";

export type CheckoutFormat = "pdf" | "docx";

export type PendingCheckoutRecord = {
  reference: string;
  email: string;
  plan: string;
  format: CheckoutFormat | null;
  documentType: string | null;
  payload: unknown;
};

type MemoryCheckout = PendingCheckoutRecord & { expiresAt: number };

const memoryCheckouts = new Map<string, MemoryCheckout>();
const TTL_MS = 2 * 60 * 60 * 1000;
const MAX_PAYLOAD_CHARS = 1_500_000;

let tableReady: Promise<void> | null = null;

export function ensurePendingCheckoutsTable(): Promise<void> {
  if (!tableReady) {
    tableReady = pool
      .query(`
        CREATE TABLE IF NOT EXISTS pending_checkouts (
          id SERIAL PRIMARY KEY,
          reference TEXT UNIQUE NOT NULL,
          email TEXT NOT NULL,
          plan TEXT NOT NULL,
          format TEXT,
          document_type TEXT,
          payload TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW() NOT NULL,
          expires_at TIMESTAMP NOT NULL
        )
      `)
      .then(() => undefined)
      .catch((err) => {
        tableReady = null;
        throw err;
      });
  }
  return tableReady;
}

function normalizeFormat(value: unknown): CheckoutFormat | null {
  return value === "docx" || value === "pdf" ? value : null;
}

export function serializeCheckoutPayload(payload: unknown): string {
  const json = JSON.stringify(payload ?? {});
  if (json.length > MAX_PAYLOAD_CHARS) {
    throw new Error("The document is too large to save for checkout.");
  }
  return json;
}

export async function savePendingCheckout(record: PendingCheckoutRecord): Promise<void> {
  const expiresAt = Date.now() + TTL_MS;
  const payload = serializeCheckoutPayload(record.payload);
  memoryCheckouts.set(record.reference, { ...record, payload: record.payload, expiresAt });

  try {
    await ensurePendingCheckoutsTable();
    await db.delete(pendingCheckouts).where(sql`${pendingCheckouts.expiresAt} < now()`).catch(() => undefined);
    await db
      .insert(pendingCheckouts)
      .values({
        reference: record.reference,
        email: record.email,
        plan: record.plan,
        format: record.format,
        documentType: record.documentType,
        payload,
        expiresAt: new Date(expiresAt),
      })
      .onConflictDoUpdate({
        target: pendingCheckouts.reference,
        set: {
          email: record.email,
          plan: record.plan,
          format: record.format,
          documentType: record.documentType,
          payload,
          expiresAt: new Date(expiresAt),
        },
      });
  } catch (err) {
    console.warn("Could not persist pending checkout in the database:", err);
  }
}

export async function loadPendingCheckout(reference: string): Promise<PendingCheckoutRecord | null> {
  const cleaned = reference.trim();
  if (!cleaned) return null;

  try {
    await ensurePendingCheckoutsTable();
    const rows = await db
      .select()
      .from(pendingCheckouts)
      .where(sql`${pendingCheckouts.reference} = ${cleaned} AND ${pendingCheckouts.expiresAt} > now()`);
    if (rows[0]) {
      let payload: unknown = {};
      try {
        payload = JSON.parse(rows[0].payload);
      } catch {
        payload = {};
      }
      return {
        reference: rows[0].reference,
        email: rows[0].email,
        plan: rows[0].plan,
        format: normalizeFormat(rows[0].format),
        documentType: rows[0].documentType,
        payload,
      };
    }
  } catch (err) {
    console.warn("Could not load pending checkout from the database:", err);
  }

  const memory = memoryCheckouts.get(cleaned);
  if (!memory || memory.expiresAt < Date.now()) {
    memoryCheckouts.delete(cleaned);
    return null;
  }
  return {
    reference: memory.reference,
    email: memory.email,
    plan: memory.plan,
    format: memory.format,
    documentType: memory.documentType,
    payload: memory.payload,
  };
}

