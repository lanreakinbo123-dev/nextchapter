import { pool } from "@/db";
import { SUPPORTING_STATEMENT_SERVICE } from "@/lib/config";
import { ensurePhase3Tables } from "@/lib/phase3-db";
import { fetchPaystackTransaction, isSupportingStatementAmount, metadataServiceCode } from "@/lib/payment";
import type { ServiceOrder, ServiceOrderStatus } from "@/lib/service-orders";

export type SupportingStatementRecord = {
  id: number;
  email: string;
  title: string;
  jobTitle: string;
  organisation: string | null;
  template: string | null;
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
      amountNaira: SUPPORTING_STATEMENT_SERVICE.amountNaira,
      amountKobo: SUPPORTING_STATEMENT_SERVICE.amountKobo,
      label: SUPPORTING_STATEMENT_SERVICE.label,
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
  return new Date(paidAt.getTime() + SUPPORTING_STATEMENT_SERVICE.durationMs);
}

export function isPassActive(order: ServiceOrder | null): boolean {
  if (!order || order.status !== "paid" || !order.paidAt) return false;
  return Date.now() <= passExpiresAt(order.paidAt).getTime();
}

export async function createSupportingStatementOrder(input: {
  reference: string;
  email: string;
}): Promise<ServiceOrder> {
  await ensurePhase3Tables();
  const snapshot = {
    amountNaira: SUPPORTING_STATEMENT_SERVICE.amountNaira,
    amountKobo: SUPPORTING_STATEMENT_SERVICE.amountKobo,
    label: SUPPORTING_STATEMENT_SERVICE.label,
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
      SUPPORTING_STATEMENT_SERVICE.code,
      SUPPORTING_STATEMENT_SERVICE.amountKobo,
      SUPPORTING_STATEMENT_SERVICE.amountNaira,
      JSON.stringify(snapshot),
      JSON.stringify({}),
    ]
  );
  return mapOrder(result.rows[0]);
}

export async function loadSupportingStatementOrder(reference: string): Promise<ServiceOrder | null> {
  await ensurePhase3Tables();
  const result = await pool.query(`SELECT * FROM service_orders WHERE reference = $1`, [reference.trim()]);
  return result.rows[0] ? mapOrder(result.rows[0]) : null;
}

export async function latestPaidSupportingStatementPass(email: string): Promise<ServiceOrder | null> {
  await ensurePhase3Tables();
  const result = await pool.query(
    `SELECT * FROM service_orders
     WHERE email = $1 AND service_code = $2 AND status = 'paid'
     ORDER BY paid_at DESC NULLS LAST, created_at DESC
     LIMIT 1`,
    [email.trim().toLowerCase(), SUPPORTING_STATEMENT_SERVICE.code]
  );
  return result.rows[0] ? mapOrder(result.rows[0]) : null;
}

export async function listSupportingStatementOrders(email: string): Promise<ServiceOrder[]> {
  await ensurePhase3Tables();
  const result = await pool.query(
    `SELECT * FROM service_orders
     WHERE email = $1 AND service_code = $2
     ORDER BY created_at DESC
     LIMIT 50`,
    [email.trim().toLowerCase(), SUPPORTING_STATEMENT_SERVICE.code]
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

export async function fulfillSupportingStatementPayment(reference: string): Promise<
  | { order: ServiceOrder; alreadyPaid: boolean }
  | { error: string; retryable?: boolean; status?: ServiceOrderStatus }
> {
  const order = await loadSupportingStatementOrder(reference);
  if (!order || order.serviceCode !== SUPPORTING_STATEMENT_SERVICE.code) {
    return { error: "No Supporting Statement Generator order was found for that reference." };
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
  const expectedKobo = SUPPORTING_STATEMENT_SERVICE.amountKobo;
  if (order.amountKobo !== expectedKobo || order.serviceCode !== SUPPORTING_STATEMENT_SERVICE.code) {
    return { error: "This order is not a ₦10,000 Supporting Statement Generator pass." };
  }
  if (requested && requested !== expectedKobo) {
    return { error: "This payment does not match the ₦10,000 Supporting Statement Generator price." };
  }
  if (!requested && charged !== expectedKobo && !isSupportingStatementAmount(charged)) {
    return { error: "This payment does not match the ₦10,000 Supporting Statement Generator price." };
  }
  if (charged && charged < expectedKobo) {
    return { error: "This payment does not match the ₦10,000 Supporting Statement Generator price." };
  }
  const serviceCode = metadataServiceCode(tx);
  if (serviceCode && serviceCode !== SUPPORTING_STATEMENT_SERVICE.code) {
    return { error: "This payment is not a Supporting Statement Generator purchase." };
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

  if (updated.rows[0]) {
    return { order: mapOrder(updated.rows[0]), alreadyPaid: false };
  }
  const latest = await loadSupportingStatementOrder(reference);
  if (latest?.status === "paid") return { order: latest, alreadyPaid: true };
  return { error: "Could not record this payment. Please try again.", retryable: true };
}

function mapStatement(row: Record<string, unknown>): SupportingStatementRecord {
  return {
    id: Number(row.id),
    email: String(row.email),
    title: String(row.title),
    jobTitle: String(row.job_title),
    organisation: row.organisation ? String(row.organisation) : null,
    template: row.template ? String(row.template) : null,
    content: String(row.content),
    payload: parseJson(String(row.payload || "{}"), {}),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function saveSupportingStatement(input: {
  id?: number;
  email: string;
  title: string;
  jobTitle: string;
  organisation?: string;
  template?: string;
  content: string;
  payload: unknown;
}): Promise<SupportingStatementRecord> {
  await ensurePhase3Tables();
  const email = input.email.trim().toLowerCase();
  if (input.id) {
    const updated = await pool.query(
      `UPDATE supporting_statements
       SET title = $3, job_title = $4, organisation = $5, template = $6, content = $7, payload = $8, updated_at = NOW()
       WHERE id = $1 AND email = $2
       RETURNING *`,
      [
        input.id,
        email,
        input.title,
        input.jobTitle,
        input.organisation || null,
        input.template || null,
        input.content,
        JSON.stringify(input.payload ?? {}),
      ]
    );
    if (updated.rows[0]) return mapStatement(updated.rows[0]);
  }
  const inserted = await pool.query(
    `INSERT INTO supporting_statements (email, title, job_title, organisation, template, content, payload)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      email,
      input.title,
      input.jobTitle,
      input.organisation || null,
      input.template || null,
      input.content,
      JSON.stringify(input.payload ?? {}),
    ]
  );
  return mapStatement(inserted.rows[0]);
}

export async function listSupportingStatements(email: string): Promise<SupportingStatementRecord[]> {
  await ensurePhase3Tables();
  const result = await pool.query(
    `SELECT * FROM supporting_statements WHERE email = $1 ORDER BY updated_at DESC LIMIT 50`,
    [email.trim().toLowerCase()]
  );
  return result.rows.map(mapStatement);
}

export async function loadSupportingStatement(id: number, email: string): Promise<SupportingStatementRecord | null> {
  await ensurePhase3Tables();
  const result = await pool.query(`SELECT * FROM supporting_statements WHERE id = $1 AND email = $2`, [
    id,
    email.trim().toLowerCase(),
  ]);
  return result.rows[0] ? mapStatement(result.rows[0]) : null;
}
