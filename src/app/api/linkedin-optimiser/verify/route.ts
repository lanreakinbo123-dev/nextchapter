import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { LINKEDIN_OPTIMISER_SERVICE } from "@/lib/config";
import { linkedInDisabledResponse, loginRequiredResponse } from "@/lib/linkedin-optimiser-http";
import {
  fulfillLinkedInPayment,
  isPassActive,
  loadLinkedInOrder,
  passExpiresAt,
} from "@/lib/linkedin-optimiser-orders";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const disabled = await linkedInDisabledResponse();
  if (disabled) return disabled;
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  let body: { reference?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the Paystack reference to confirm this pass." }, { status: 400 });
  }
  const reference = (body.reference || "").trim();
  if (!reference) {
    return NextResponse.json({ error: "Enter the transaction reference from your Paystack receipt." }, { status: 400 });
  }

  const order = await loadLinkedInOrder(reference);
  if (!order || order.email !== session.email || order.serviceCode !== LINKEDIN_OPTIMISER_SERVICE.code) {
    return NextResponse.json({ error: "This LinkedIn purchase was not found on your account." }, { status: 404 });
  }

  const fulfilled = await fulfillLinkedInPayment(reference);
  if ("error" in fulfilled) {
    const status = fulfilled.retryable ? 503 : 402;
    return NextResponse.json(
      { error: fulfilled.error, code: fulfilled.retryable ? "verification_unavailable" : "payment_unconfirmed" },
      { status }
    );
  }

  const paidAt = fulfilled.order.paidAt;
  return NextResponse.json({
    ok: true,
    paid: true,
    alreadyPaid: fulfilled.alreadyPaid,
    reference,
    serviceCode: LINKEDIN_OPTIMISER_SERVICE.code,
    amountNaira: fulfilled.order.amountNaira,
    paidAt: paidAt?.toISOString() || null,
    expiresAt: paidAt ? passExpiresAt(paidAt).toISOString() : null,
    active: isPassActive(fulfilled.order),
  });
}
