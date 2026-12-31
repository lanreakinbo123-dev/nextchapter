import { pool } from "@/db";
import { JD_MATCHER_SERVICE } from "@/lib/config";
import { ensurePhase2Tables } from "@/lib/phase2-db";
import { fetchPaystackTransaction, isJdMatcherAmount, metadataServiceCode } from "@/lib/payment";
import { hashMatchInput, type JdMatchReport } from "@/lib/jd-matcher";

export type ServiceOrderStatus = "pending" | "paid" | "failed" | "abandoned" | "refunded";

export type MatcherOrderPayload = {
  cvText: string;
  jobDescription: string;
  cvFilename: string;
  cvHash: string;
  jdHash: string;
};

export type ServiceOrder = {
  id: number;
  reference: string;
  email: string;
  serviceCode: string;
  amountKobo: number;
  amountNaira: number;
  currency: string;
  status: ServiceOrderStatus;
  priceSnapshot: { amountNaira: number; amountKobo: number; label: string };
  payload: MatcherOrderPayload;
  paystackReference: string | null;
  lastError: string | null;
  analysisCount: number;
  paidAt: Date | null;
  createdAt: Date;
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
      amountNaira: JD_MATCHER_SERVICE.amountNaira,
      amountKobo: JD_MATCHER_SERVICE.amountKobo,
      label: JD_MATCHER_SERVICE.label,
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

export async function createMatcherOrder(input: {
  reference: string;
  email: string;
  cvText: string;
  jobDescription: string;
  cvFilename: string;
}): Promise<ServiceOrder> {
  await ensurePhase2Tables();
  const payload: MatcherOrderPayload = {
    cvText: input.cvText,
    jobDescription: input.jobDescription,
    cvFilename: input.cvFilename,
    cvHash: hashMatchInput(input.cvText),
    jdHash: hashMatchInput(input.jobDescription),
  };
  const snapshot = {
    amountNaira: JD_MATCHER_SERVICE.amountNaira,
    amountKobo: JD_MATCHER_SERVICE.amountKobo,
    label: JD_MATCHER_SERVICE.label,
  };
  const result = await pool.query(
    `INSERT INTO service_orders
      (reference, email, service_code, amount_kobo, amount_naira, currency, status, price_snapshot, payload)
     VALUES ($1, $2, $3, $4, $5, 'NGN', 'pending', $6, $7)
     RETURNING *`,
    [
      input.reference,
      input.email.trim().toLowerCase(),
      JD_MATCHER_SERVICE.code,
      JD_MATCHER_SERVICE.amountKobo,
      JD_MATCHER_SERVICE.amountNaira,
      JSON.stringify(snapshot),
      JSON.stringify(payload),
    ]
  );
  return mapOrder(result.rows[0]);
}

export async function loadServiceOrder(reference: string): Promise<ServiceOrder | null> {
  await ensurePhase2Tables();
  const result = await pool.query(`SELECT * FROM service_orders WHERE reference = $1`, [reference.trim()]);
  return result.rows[0] ? mapOrder(result.rows[0]) : null;
}

export async function listMatcherOrders(email: string): Promise<ServiceOrder[]> {
  await ensurePhase2Tables();
  const result = await pool.query(
    `SELECT * FROM service_orders
     WHERE email = $1 AND service_code = $2
     ORDER BY created_at DESC
     LIMIT 50`,
    [email.trim().toLowerCase(), JD_MATCHER_SERVICE.code]
  );
  return result.rows.map(mapOrder);
}

export async function markOrderStatus(reference: string, status: ServiceOrderStatus, lastError?: string | null): Promise<void> {
  await ensurePhase2Tables();
  await pool.query(
    `UPDATE service_orders
     SET status = $2, last_error = $3, updated_at = NOW()
     WHERE reference = $1 AND status <> 'paid'`,
    [reference, status, lastError || null]
  );
}

export async function fulfillMatcherPayment(reference: string): Promise<
  | { order: ServiceOrder; alreadyPaid: boolean }
  | { error: string; retryable?: boolean; status?: ServiceOrderStatus }
> {
  const order = await loadServiceOrder(reference);
  if (!order || order.serviceCode !== JD_MATCHER_SERVICE.code) {
    return { error: "No Job Description CV Matcher order was found for that reference." };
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
  const expectedKobo = JD_MATCHER_SERVICE.amountKobo;
  if (order.amountKobo !== expectedKobo || order.serviceCode !== JD_MATCHER_SERVICE.code) {
    return { error: "This order is not a ₦2,000 Job Description CV Matcher purchase." };
  }
  if (requested && requested !== expectedKobo) {
    return { error: "This payment does not match the ₦2,000 Job Description CV Matcher price." };
  }
  if (!requested && charged !== expectedKobo && !isJdMatcherAmount(charged)) {
    return { error: "This payment does not match the ₦2,000 Job Description CV Matcher price." };
  }
  if (charged && charged < expectedKobo) {
    return { error: "This payment does not match the ₦2,000 Job Description CV Matcher price." };
  }
  const serviceCode = metadataServiceCode(tx);
  if (serviceCode && serviceCode !== JD_MATCHER_SERVICE.code) {
    return { error: "This payment is not a Job Description CV Matcher purchase." };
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
  const latest = await loadServiceOrder(reference);
  if (latest?.status === "paid") return { order: latest, alreadyPaid: true };
  return { error: "Could not record this payment. Please try again.", retryable: true };
}

export function regenerationState(order: ServiceOrder): {
  allowed: boolean;
  remaining: number;
  reason?: string;
} {
  if (order.status !== "paid" || !order.paidAt) {
    return { allowed: false, remaining: 0, reason: "Payment is required before analysis." };
  }
  const maxTotal = 1 + JD_MATCHER_SERVICE.maxRegenerations;
  const remaining = Math.max(0, maxTotal - order.analysisCount);
  if (order.analysisCount === 0) return { allowed: true, remaining };
  const expires = order.paidAt.getTime() + JD_MATCHER_SERVICE.regenWindowMs;
  if (Date.now() > expires) {
    return { allowed: false, remaining: 0, reason: "The 24-hour regeneration window for this payment has ended." };
  }
  if (order.analysisCount >= maxTotal) {
    return { allowed: false, remaining: 0, reason: "This payment has used its analysis and 2 regenerations." };
  }
  return { allowed: true, remaining };
}

export async function saveMatcherReport(order: ServiceOrder, report: JdMatchReport): Promise<number> {
  await ensurePhase2Tables();
  const inserted = await pool.query(
    `INSERT INTO jd_match_reports (order_id, email, reference, cv_hash, jd_hash, score, report_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [
      order.id,
      order.email,
      order.reference,
      order.payload.cvHash,
      order.payload.jdHash,
      report.score,
      JSON.stringify(report),
    ]
  );
  await pool.query(
    `UPDATE service_orders
     SET analysis_count = analysis_count + 1, last_error = NULL, updated_at = NOW()
     WHERE id = $1`,
    [order.id]
  );
  return Number(inserted.rows[0].id);
}

export async function latestMatcherReport(reference: string, email: string): Promise<JdMatchReport | null> {
  await ensurePhase2Tables();
  const result = await pool.query(
    `SELECT report_json FROM jd_match_reports
     WHERE reference = $1 AND email = $2
     ORDER BY created_at DESC
     LIMIT 1`,
    [reference, email.trim().toLowerCase()]
  );
  if (!result.rows[0]) return null;
  return parseJson<JdMatchReport | null>(String(result.rows[0].report_json), null);
}

export async function listMatcherReports(email: string): Promise<
  Array<{
    id: number;
    reference: string;
    score: number;
    createdAt: string;
    status: string;
    amountNaira: number;
  }>
> {
  await ensurePhase2Tables();
  const result = await pool.query(
    `SELECT r.id, r.reference, r.score, r.created_at, o.status, o.amount_naira
     FROM jd_match_reports r
     JOIN service_orders o ON o.id = r.order_id
     WHERE r.email = $1
     ORDER BY r.created_at DESC
     LIMIT 50`,
    [email.trim().toLowerCase()]
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    reference: String(row.reference),
    score: Number(row.score),
    createdAt: new Date(String(row.created_at)).toISOString(),
    status: String(row.status),
    amountNaira: Number(row.amount_naira),
  }));
}

export async function recordMatcherGenerationFailure(reference: string, message: string): Promise<void> {
  await ensurePhase2Tables();
  await pool.query(
    `UPDATE service_orders SET last_error = $2, updated_at = NOW() WHERE reference = $1`,
    [reference, message.slice(0, 400)]
  );
}
