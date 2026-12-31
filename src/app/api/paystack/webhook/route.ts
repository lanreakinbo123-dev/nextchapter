import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";
import {
  PLANS,
  accessFromTransaction,
  isJdMatcherTransaction,
  isPaystackConfigured,
  fetchPaystackTransaction,
  verifyPaystackReference,
  verifyPaystackWebhookSignature,
} from "@/lib/payment";
import { fulfillMatcherPayment, loadServiceOrder } from "@/lib/service-orders";
import { JD_MATCHER_SERVICE } from "@/lib/config";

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
    const matcherOrder = await loadServiceOrder(reference).catch(() => null);
    const raw = matcherOrder ? null : await fetchPaystackTransaction(reference);
    const matcherTx = raw && !("error" in raw) ? raw : null;
    if (matcherOrder?.serviceCode === JD_MATCHER_SERVICE.code || (matcherTx && isJdMatcherTransaction(matcherTx))) {
      const fulfilled = await fulfillMatcherPayment(reference);
      if ("error" in fulfilled) {
        console.warn("Webhook matcher payment did not fulfill:", fulfilled.error);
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
