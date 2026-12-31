import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";
import {
  PLANS,
  applyAccessCookie,
  findPaidAccessByEmail,
  isPaystackConfigured,
  verifyPaystackReference,
  type PaidAccess,
} from "@/lib/payment";
import { loadPendingCheckout } from "@/lib/pending-checkout";
import { loadServiceOrder } from "@/lib/service-orders";
import { loadSupportingStatementOrder } from "@/lib/supporting-statement-orders";
import { loadLinkedInOrder } from "@/lib/linkedin-optimiser-orders";
import { loadSopStudentVisaOrder } from "@/lib/sop-student-visa-orders";
import { JD_MATCHER_SERVICE, LINKEDIN_OPTIMISER_SERVICE, SOP_STUDENT_VISA_SERVICE, SUPPORTING_STATEMENT_SERVICE } from "@/lib/config";

export const dynamic = "force-dynamic";

const attempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function rateLimited(req: NextRequest): boolean {
  const key = clientKey(req);
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now > current.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  current.count += 1;
  return current.count > 20;
}

async function recordSubscription(access: PaidAccess) {
  try {
    await db.insert(subscriptions).values({
      plan: access.plan,
      amount: PLANS[access.plan].amountNaira,
      currency: "NGN",
      email: access.email || "unknown@paystack.local",
      fullName: access.email || "Paystack customer",
      paymentMethod: "paystack",
      status: "active",
      paystackReference: access.reference,
      paidAt: new Date(access.paidAt),
      expiresAt: new Date(access.exp),
    });
  } catch (err) {
    console.warn("Could not record verified subscription:", err);
  }
}

export async function POST(req: NextRequest) {
  if (rateLimited(req)) {
    return NextResponse.json({ error: "Too many verification attempts. Please wait a few minutes." }, { status: 429 });
  }

  if (!isPaystackConfigured()) {
    return NextResponse.json(
      {
        error:
          "Payment could not be confirmed yet. If you already paid, keep your Paystack receipt and try again shortly.",
        code: "verification_unavailable",
      },
      { status: 503 }
    );
  }

  let body: { reference?: string; email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the Paystack reference or the email used to pay." }, { status: 400 });
  }

  const reference = (body.reference || "").trim();
  const email = (body.email || "").trim();
  if (!reference && !email) {
    return NextResponse.json(
      { error: "Enter the email you paid with, or the transaction reference from your Paystack receipt." },
      { status: 400 }
    );
  }

  if (reference) {
    const matcherOrder = await loadServiceOrder(reference).catch(() => null);
    if (matcherOrder?.serviceCode === JD_MATCHER_SERVICE.code) {
      return NextResponse.json(
        {
          error: "This payment is for the Job Description CV Matcher. Open the matcher page to confirm it.",
          code: "matcher_payment",
        },
        { status: 409 }
      );
    }
    const supportingOrder = await loadSupportingStatementOrder(reference).catch(() => null);
    if (supportingOrder?.serviceCode === SUPPORTING_STATEMENT_SERVICE.code) {
      return NextResponse.json(
        {
          error: "This payment is for the Supporting Statement Generator. Open the supporting statement page to confirm it.",
          code: "supporting_statement_payment",
        },
        { status: 409 }
      );
    }
    const sopOrder = await loadSopStudentVisaOrder(reference).catch(() => null);
    if (sopOrder?.serviceCode === SOP_STUDENT_VISA_SERVICE.code) {
      return NextResponse.json(
        {
          error: "This payment is for the Student Visa Statement of Purpose. Open the Statement of Purpose builder to confirm it.",
          code: "sop_student_visa_payment",
        },
        { status: 409 }
      );
    }
    const linkedInOrder = await loadLinkedInOrder(reference).catch(() => null);
    if (linkedInOrder?.serviceCode === LINKEDIN_OPTIMISER_SERVICE.code) {
      return NextResponse.json(
        {
          error: "This payment is for the LinkedIn Profile Optimiser. Open the LinkedIn page to confirm it.",
          code: "linkedin_payment",
        },
        { status: 409 }
      );
    }
  }

  const result = reference ? await verifyPaystackReference(reference) : await findPaidAccessByEmail(email);
  if ("error" in result) {
    const status = result.retryable ? 503 : 402;
    return NextResponse.json({ error: result.error, code: result.retryable ? "verification_unavailable" : "payment_unconfirmed" }, { status });
  }

  await recordSubscription(result);

  const pending = reference ? await loadPendingCheckout(result.reference) : null;

  const res = NextResponse.json({
    ok: true,
    paid: true,
    plan: result.plan,
    email: result.email,
    expiresAt: new Date(result.exp).toISOString(),
    pending: pending
      ? {
          reference: pending.reference,
          format: pending.format,
          documentType: pending.documentType,
          payload: pending.payload,
        }
      : null,
  });
  applyAccessCookie(res, result);
  return res;
}
