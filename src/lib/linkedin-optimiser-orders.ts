import { pool } from "@/db";
import { LINKEDIN_OPTIMISER_SERVICE } from "@/lib/config";
import { ensurePhase4Tables } from "@/lib/phase4-db";
import { fetchPaystackTransaction, metadataServiceCode } from "@/lib/payment";
import type { ServiceOrder, ServiceOrderStatus } from "@/lib/service-orders";
import type { LinkedInOptimisation } from "@/lib/ai/validate";

export type LinkedInRecord = {
  id: number;
  email: string;
  title: string;
  content: string;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapOrder(row: Record<string, unknown>): ServiceOrder {
  return {
    id: Number(row.id),
    reference: String(row.reference),
    email: String(row.email),
    serviceCode: String(row.service_code),
    amountKobo: Number(row.amount_kobo),
    amountNaira: Number(row.amount_naira),
    currency: String(row.currency || "NGN"),
    status: String(row.status) as ServiceOrderStatus,
    priceSnapshot: parseJson(String(row.price_snapshot || "{}"), {
      amountNaira: LINKEDIN_OPTIMISER_SERVICE.amountNaira,
      amountKobo: LINKEDIN_OPTIMISER_SERVICE.amountKobo,
      label: LINKEDIN_OPTIMISER_SERVICE.label,
    }),
    payload: parseJson(String(row.payload || "{}"), {
      cvText: "",
      jobDescription: "",
      cvFilename: "",
      cvHash: "",
      jdHash: "",
    }),
    paystackReference: row.paystack_reference ? String(row.paystack_reference) : null,
    lastError: row.last_error ? String(row.last_error) : null,
    analysisCount: Number(row.analysis_count || 0),
    paidAt: row.paid_at ? new Date(String(row.paid_at)) : null,
    createdAt: new Date(String(row.created_at)),
  };
}

export function passExpiresAt(paidAt: Date): Date {
  return new Date(paidAt.getTime() + LINKEDIN_OPTIMISER_SERVICE.durationMs);
}

export function isPassActive(order: ServiceOrder | null): boolean {
  if (!order || order.status !== "paid" || !order.paidAt) return false;
  return Date.now() <= passExpiresAt(order.paidAt).getTime();
}

export async function createLinkedInOrder(input: { reference: string; email: string }): Promise<ServiceOrder> {
  await ensurePhase4Tables();
  const snapshot = {
    amountNaira: LINKEDIN_OPTIMISER_SERVICE.amountNaira,
    amountKobo: LINKEDIN_OPTIMISER_SERVICE.amountKobo,
    label: LINKEDIN_OPTIMISER_SERVICE.label,
    durationDays: 7,
  };
  const result = await pool.query(
    `INSERT INTO service_orders
      (reference, email, service_code, amount_kobo, amount_naira, currency, status, price_snapshot, payload)
     VALUES ($1, $2, $3, $4, $5, 'NGN', 'pending', $6, $7)
     RETURNING *`,
    [
      input.reference,
      input.email.trim().toLowerCase(),
      LINKEDIN_OPTIMISER_SERVICE.code,
      LINKEDIN_OPTIMISER_SERVICE.amountKobo,
      LINKEDIN_OPTIMISER_SERVICE.amountNaira,
      JSON.stringify(snapshot),
      JSON.stringify({}),
    ]
  );
  return mapOrder(result.rows[0]);
}

export async function loadLinkedInOrder(reference: string): Promise<ServiceOrder | null> {
  await ensurePhase4Tables();
  const result = await pool.query(`SELECT * FROM service_orders WHERE reference = $1`, [reference.trim()]);
  return result.rows[0] ? mapOrder(result.rows[0]) : null;
}

export async function latestPaidLinkedInPass(email: string): Promise<ServiceOrder | null> {
  await ensurePhase4Tables();
  const result = await pool.query(
    `SELECT * FROM service_orders
     WHERE email = $1 AND service_code = $2 AND status = 'paid'
     ORDER BY paid_at DESC NULLS LAST, created_at DESC
     LIMIT 1`,
    [email.trim().toLowerCase(), LINKEDIN_OPTIMISER_SERVICE.code]
  );
  return result.rows[0] ? mapOrder(result.rows[0]) : null;
}

export async function listLinkedInOrders(email: string): Promise<ServiceOrder[]> {
  await ensurePhase4Tables();
  const result = await pool.query(
    `SELECT * FROM service_orders
     WHERE email = $1 AND service_code = $2
     ORDER BY created_at DESC
     LIMIT 50`,
    [email.trim().toLowerCase(), LINKEDIN_OPTIMISER_SERVICE.code]
  );
  return result.rows.map(mapOrder);
}

async function markOrderStatus(reference: string, status: ServiceOrderStatus, lastError?: string | null): Promise<void> {
  await pool.query(
    `UPDATE service_orders
     SET status = $2, last_error = $3, updated_at = NOW()
     WHERE reference = $1 AND status <> 'paid'`,
    [reference, status, lastError || null]
  );
}

export async function fulfillLinkedInPayment(reference: string): Promise<
  | { order: ServiceOrder; alreadyPaid: boolean }
  | { error: string; retryable?: boolean; status?: ServiceOrderStatus }
> {
  const order = await loadLinkedInOrder(reference);
  if (!order || order.serviceCode !== LINKEDIN_OPTIMISER_SERVICE.code) {
    return { error: "No LinkedIn Profile Optimiser order was found for that reference." };
  }
  if (order.status === "paid") {
    return { order, alreadyPaid: true };
  }

  const tx = await fetchPaystackTransaction(reference);
  if ("error" in tx) return tx;

  const txStatus = String(tx.status || "").toLowerCase();
  if (txStatus === "failed") {
    await markOrderStatus(reference, "failed", "Paystack marked this payment as failed.");
    return { error: "Paystack marked this payment as failed. You can try checkout again.", status: "failed" };
  }
  if (txStatus === "abandoned") {
    await markOrderStatus(reference, "abandoned", "This checkout was abandoned.");
    return { error: "This checkout was abandoned. You can start payment again.", status: "abandoned" };
  }
  if (txStatus !== "success") {
    return { error: "Paystack has not confirmed this payment as successful.", retryable: true };
  }
  if ((tx.currency || "NGN").toUpperCase() !== "NGN") {
    return { error: "This payment is not in Nigerian Naira." };
  }

  const requested = Number(tx.requested_amount || 0);
  const charged = Number(tx.amount || 0);
  if (order.amountKobo !== LINKEDIN_OPTIMISER_SERVICE.amountKobo || order.serviceCode !== LINKEDIN_OPTIMISER_SERVICE.code) {
    return { error: "This order is not a ₦5,000 LinkedIn Profile Optimiser pass." };
  }
  if (requested && requested !== LINKEDIN_OPTIMISER_SERVICE.amountKobo) {
    return { error: "This payment does not match the ₦5,000 LinkedIn Profile Optimiser price." };
  }
  if (charged && charged < LINKEDIN_OPTIMISER_SERVICE.amountKobo) {
    return { error: "This payment does not match the ₦5,000 LinkedIn Profile Optimiser price." };
  }
  const serviceCode = metadataServiceCode(tx);
  if (serviceCode !== LINKEDIN_OPTIMISER_SERVICE.code) {
    return { error: "This payment is not a LinkedIn Profile Optimiser purchase." };
  }

  const paidAtRaw = tx.paid_at || tx.paidAt || tx.created_at;
  const paidAt = paidAtRaw && Number.isFinite(Date.parse(paidAtRaw)) ? new Date(paidAtRaw) : new Date();
  const updated = await pool.query(
    `UPDATE service_orders
     SET status = 'paid',
         paystack_reference = $2,
         paid_at = $3,
         last_error = NULL,
         updated_at = NOW()
     WHERE reference = $1 AND status <> 'paid'
     RETURNING *`,
    [reference, String(tx.reference || reference), paidAt]
  );
  if (updated.rows[0]) return { order: mapOrder(updated.rows[0]), alreadyPaid: false };
  const latest = await loadLinkedInOrder(reference);
  if (latest?.status === "paid") return { order: latest, alreadyPaid: true };
  return { error: "Could not record this payment. Please try again.", retryable: true };
}

function mapRecord(row: Record<string, unknown>): LinkedInRecord {
  return {
    id: Number(row.id),
    email: String(row.email),
    title: String(row.title),
    content: String(row.content),
    payload: parseJson(String(row.payload || "{}"), {}),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function saveLinkedInOptimisation(input: {
  id?: number;
  email: string;
  title: string;
  content: string;
  payload: unknown;
}): Promise<LinkedInRecord> {
  await ensurePhase4Tables();
  const email = input.email.trim().toLowerCase();
  if (input.id) {
    const updated = await pool.query(
      `UPDATE linkedin_optimisations
       SET title = $3, content = $4, payload = $5, updated_at = NOW()
       WHERE id = $1 AND email = $2
       RETURNING *`,
      [input.id, email, input.title, input.content, JSON.stringify(input.payload ?? {})]
    );
    if (updated.rows[0]) return mapRecord(updated.rows[0]);
  }
  const inserted = await pool.query(
    `INSERT INTO linkedin_optimisations (email, title, content, payload)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [email, input.title, input.content, JSON.stringify(input.payload ?? {})]
  );
  return mapRecord(inserted.rows[0]);
}

export async function listLinkedInOptimisations(email: string): Promise<LinkedInRecord[]> {
  await ensurePhase4Tables();
  const result = await pool.query(
    `SELECT * FROM linkedin_optimisations WHERE email = $1 ORDER BY updated_at DESC LIMIT 50`,
    [email.trim().toLowerCase()]
  );
  return result.rows.map(mapRecord);
}

export async function loadLinkedInOptimisation(id: number, email: string): Promise<LinkedInRecord | null> {
  await ensurePhase4Tables();
  const result = await pool.query(`SELECT * FROM linkedin_optimisations WHERE id = $1 AND email = $2`, [
    id,
    email.trim().toLowerCase(),
  ]);
  return result.rows[0] ? mapRecord(result.rows[0]) : null;
}

export type { LinkedInOptimisation };
