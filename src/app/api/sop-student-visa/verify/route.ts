import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { SOP_STUDENT_VISA_SERVICE } from "@/lib/config";
import { loginRequiredResponse } from "@/lib/sop-student-visa-http";
import {
  fulfillSopStudentVisaPayment,
  isPassActive,
  latestPaidSopStudentVisaPass,
  loadSopStudentVisaOrder,
  passExpiresAt,
} from "@/lib/sop-student-visa-orders";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  let body: { reference?: string; email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the Paystack reference or the checkout email to confirm this pass." }, { status: 400 });
  }

  const reference = (body.reference || "").trim();
  const email = (body.email || session.email).trim().toLowerCase();
  if (!reference && !email) {
    return NextResponse.json({ error: "Enter the checkout email or the transaction reference from your Paystack receipt." }, { status: 400 });
  }

  if (reference) {
    const order = await loadSopStudentVisaOrder(reference);
    if (!order || order.email !== session.email) {
      return NextResponse.json({ error: "This Student Visa Statement of Purpose purchase was not found on your account." }, { status: 404 });
    }
    const fulfilled = await fulfillSopStudentVisaPayment(reference);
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
      serviceCode: SOP_STUDENT_VISA_SERVICE.code,
      amountNaira: fulfilled.order.amountNaira,
      paidAt: paidAt?.toISOString() || null,
      expiresAt: paidAt ? passExpiresAt(paidAt).toISOString() : null,
      active: isPassActive(fulfilled.order),
    });
  }

  if (email !== session.email) {
    return NextResponse.json({ error: "Use the email on your signed-in account." }, { status: 403 });
  }
  const latest = await latestPaidSopStudentVisaPass(session.email);
  if (!latest || !isPassActive(latest)) {
    return NextResponse.json({ error: "No active Student Visa Statement of Purpose pass was found for that email." }, { status: 402 });
  }
  return NextResponse.json({
    ok: true,
    paid: true,
    alreadyPaid: true,
    reference: latest.reference,
    serviceCode: SOP_STUDENT_VISA_SERVICE.code,
    amountNaira: latest.amountNaira,
    paidAt: latest.paidAt?.toISOString() || null,
    expiresAt: latest.paidAt ? passExpiresAt(latest.paidAt).toISOString() : null,
    active: true,
  });
}
