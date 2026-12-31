import { pool } from "@/db";
import { SOP_STUDENT_VISA_SERVICE } from "@/lib/config";
import { ensurePhase2Tables } from "@/lib/phase2-db";
import { fetchPaystackTransaction, metadataServiceCode } from "@/lib/payment";
import type { ServiceOrder, ServiceOrderStatus } from "@/lib/service-orders";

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
      amountNaira: SOP_STUDENT_VISA_SERVICE.amountNaira,
      amountKobo: SOP_STUDENT_VISA_SERVICE.amountKobo,
      label: SOP_STUDENT_VISA_SERVICE.label,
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
  return new Date(paidAt.getTime() + SOP_STUDENT_VISA_SERVICE.durationMs);
}

export function isPassActive(order: ServiceOrder | null): boolean {
  if (!order || order.status !== "paid" || !order.paidAt) return false;
  if (order.serviceCode !== SOP_STUDENT_VISA_SERVICE.code) return false;
  return Date.now() <= passExpiresAt(order.paidAt).getTime();
}

export async function createSopStudentVisaOrder(input: { reference: string; email: string }): Promise<ServiceOrder> {
  await ensurePhase2Tables();
  const snapshot = {
    amountNaira: SOP_STUDENT_VISA_SERVICE.amountNaira,
    amountKobo: SOP_STUDENT_VISA_SERVICE.amountKobo,
    label: SOP_STUDENT_VISA_SERVICE.label,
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
      SOP_STUDENT_VISA_SERVICE.code,
      SOP_STUDENT_VISA_SERVICE.amountKobo,
      SOP_STUDENT_VISA_SERVICE.amountNaira,
      JSON.stringify(snapshot),
      JSON.stringify({}),
    ]
  );
  return mapOrder(result.rows[0]);
}

export async function loadSopStudentVisaOrder(reference: string): Promise<ServiceOrder | null> {
  await ensurePhase2Tables();
  const result = await pool.query(`SELECT * FROM service_orders WHERE reference = $1`, [reference.trim()]);
  const order = result.rows[0] ? mapOrder(result.rows[0]) : null;
  if (!order || order.serviceCode !== SOP_STUDENT_VISA_SERVICE.code) return null;
  return order;
}

export async function latestPaidSopStudentVisaPass(email: string): Promise<ServiceOrder | null> {
  await ensurePhase2Tables();
  const result = await pool.query(
    `SELECT * FROM service_orders
     WHERE email = $1 AND service_code = $2 AND status = 'paid'
     ORDER BY paid_at DESC NULLS LAST, created_at DESC
     LIMIT 1`,
    [email.trim().toLowerCase(), SOP_STUDENT_VISA_SERVICE.code]
  );
  return result.rows[0] ? mapOrder(result.rows[0]) : null;
}

async function markOrderStatus(reference: string, status: ServiceOrderStatus, lastError?: string | null): Promise<void> {
  await pool.query(
    `UPDATE service_orders
     SET status = $2, last_error = $3, updated_at = NOW()
     WHERE reference = $1 AND status <> 'paid'`,
    [reference, status, lastError || null]
  );
}

export async function fulfillSopStudentVisaPayment(reference: string): Promise<
  | { order: ServiceOrder; alreadyPaid: boolean }
  | { error: string; retryable?: boolean; status?: ServiceOrderStatus }
> {
  const order = await loadSopStudentVisaOrder(reference);
  if (!order) {
    return { error: "No Student Visa Statement of Purpose order was found for that reference." };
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
  if (order.amountKobo !== SOP_STUDENT_VISA_SERVICE.amountKobo || order.serviceCode !== SOP_STUDENT_VISA_SERVICE.code) {
    return { error: "This order is not a ₦10,000 Student Visa Statement of Purpose pass." };
  }
  if (requested && requested !== SOP_STUDENT_VISA_SERVICE.amountKobo) {
    return { error: "This payment does not match the ₦10,000 Student Visa Statement of Purpose price." };
  }
  if (charged && charged < SOP_STUDENT_VISA_SERVICE.amountKobo) {
    return { error: "This payment does not match the ₦10,000 Student Visa Statement of Purpose price." };
  }
  const serviceCode = metadataServiceCode(tx);
  if (serviceCode !== SOP_STUDENT_VISA_SERVICE.code) {
    return { error: "This payment is not a Student Visa Statement of Purpose purchase." };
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
  const latest = await loadSopStudentVisaOrder(reference);
  if (latest?.status === "paid") return { order: latest, alreadyPaid: true };
  return { error: "Could not record this payment. Please try again.", retryable: true };
}

export async function sopPassForEmailOrReference(input: {
  email?: string | null;
  reference?: string | null;
}): Promise<ServiceOrder | null> {
  const reference = (input.reference || "").trim();
  if (reference) {
    const fulfilled = await fulfillSopStudentVisaPayment(reference);
    if (!("error" in fulfilled) && isPassActive(fulfilled.order)) return fulfilled.order;
  }
  const email = (input.email || "").trim();
  if (!email) return null;
  const latest = await latestPaidSopStudentVisaPass(email);
  return isPassActive(latest) ? latest : null;
}
