import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";
import {
  PLANS,
  accessFromTransaction,
  isJdMatcherTransaction,
  isSupportingStatementTransaction,
  isSopStudentVisaTransaction,
  isLinkedInOptimiserTransaction,
  isPaystackConfigured,
  fetchPaystackTransaction,
  verifyPaystackReference,
  verifyPaystackWebhookSignature,
} from "@/lib/payment";
import { fulfillMatcherPayment, loadServiceOrder } from "@/lib/service-orders";
import { fulfillSupportingStatementPayment, loadSupportingStatementOrder } from "@/lib/supporting-statement-orders";
import { fulfillLinkedInPayment, loadLinkedInOrder } from "@/lib/linkedin-optimiser-orders";
import { fulfillSopStudentVisaPayment, loadSopStudentVisaOrder } from "@/lib/sop-student-visa-orders";
import { JD_MATCHER_SERVICE, LINKEDIN_OPTIMISER_SERVICE, SOP_STUDENT_VISA_SERVICE, SUPPORTING_STATEMENT_SERVICE } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!isPaystackConfigured()) {
    return NextResponse.json({ error: "Payment verification is unavailable" }, { status: 503 });
  }

  const rawBody = await req.text();
  if (!verifyPaystackWebhookSignature(rawBody, req.headers)) {
    return NextResponse.json({ error: "Invalid Paystack signature" }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const reference = event?.data?.reference;
  if (event.event === "charge.success" && reference) {
    const localOrder = await loadServiceOrder(reference).catch(() => null);
    const matcherOrder = localOrder;
    const supportingOrder = localOrder ? null : await loadSupportingStatementOrder(reference).catch(() => null);
    const linkedInOrder = localOrder ? null : await loadLinkedInOrder(reference).catch(() => null);
    const sopOrder = localOrder ? null : await loadSopStudentVisaOrder(reference).catch(() => null);
    const raw = localOrder ? null : await fetchPaystackTransaction(reference);
    const paidTx = raw && !("error" in raw) ? raw : null;
    if (matcherOrder?.serviceCode === JD_MATCHER_SERVICE.code || (paidTx && isJdMatcherTransaction(paidTx))) {
      const fulfilled = await fulfillMatcherPayment(reference);
      if ("error" in fulfilled) {
        console.warn("Webhook matcher payment did not fulfill:", fulfilled.error);
      }
      return NextResponse.json({ received: true });
    }
    if (
      sopOrder?.serviceCode === SOP_STUDENT_VISA_SERVICE.code ||
      localOrder?.serviceCode === SOP_STUDENT_VISA_SERVICE.code ||
      (paidTx && isSopStudentVisaTransaction(paidTx))
    ) {
      const fulfilled = await fulfillSopStudentVisaPayment(reference);
      if ("error" in fulfilled) {
        console.warn("Webhook Student Visa SoP payment did not fulfill:", fulfilled.error);
      }
      return NextResponse.json({ received: true });
    }
    if (
      supportingOrder?.serviceCode === SUPPORTING_STATEMENT_SERVICE.code ||
      matcherOrder?.serviceCode === SUPPORTING_STATEMENT_SERVICE.code ||
      (paidTx && isSupportingStatementTransaction(paidTx))
    ) {
      const fulfilled = await fulfillSupportingStatementPayment(reference);
      if ("error" in fulfilled) {
        console.warn("Webhook supporting statement payment did not fulfill:", fulfilled.error);
      }
      return NextResponse.json({ received: true });
    }
    if (
      localOrder?.serviceCode === LINKEDIN_OPTIMISER_SERVICE.code ||
      linkedInOrder?.serviceCode === LINKEDIN_OPTIMISER_SERVICE.code ||
      (paidTx && isLinkedInOptimiserTransaction(paidTx))
    ) {
      const fulfilled = await fulfillLinkedInPayment(reference);
      if ("error" in fulfilled) {
        console.warn("Webhook LinkedIn payment did not fulfill:", fulfilled.error);
      }
      return NextResponse.json({ received: true });
    }

    const verified = await verifyPaystackReference(reference);
    if (!("error" in verified)) {
      try {
        await db.insert(subscriptions).values({
          plan: verified.plan,
          amount: PLANS[verified.plan].amountNaira,
          currency: "NGN",
          email: verified.email || "unknown@paystack.local",
          fullName: verified.email || "Paystack customer",
          paymentMethod: "paystack",
          status: "active",
          paystackReference: verified.reference,
          paidAt: new Date(verified.paidAt),
          expiresAt: new Date(verified.exp),
        });
      } catch (err) {
        console.warn("Webhook could not record subscription:", err);
      }
    } else {
      // Still acknowledge Paystack; a later customer verify can retry.
      console.warn("Webhook charge.success did not verify:", verified.error);
    }
  } else if (event.event === "charge.success" && event.data) {
    const access = accessFromTransaction(event.data as never);
    if ("error" in access) {
      console.warn("Webhook payload was not a matching successful pass payment:", access.error);
    }
  }

  return NextResponse.json({ received: true });
}
