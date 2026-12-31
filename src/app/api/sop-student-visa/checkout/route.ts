import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { SOP_STUDENT_VISA_SERVICE } from "@/lib/config";
import {
  checkoutCallbackUrl,
  initializePaystackCharge,
  isPaystackConfigured,
  newCheckoutReference,
} from "@/lib/payment";
import { createSopStudentVisaOrder } from "@/lib/sop-student-visa-orders";
import { loginRequiredResponse, sopStudentVisaCallbackPath } from "@/lib/sop-student-visa-http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  if (!isPaystackConfigured()) {
    return NextResponse.json(
      { error: "Paystack checkout is not configured on the server yet.", code: "checkout_unavailable" },
      { status: 503 }
    );
  }
  if (SOP_STUDENT_VISA_SERVICE.amountKobo !== 1_000_000) {
    return NextResponse.json({ error: "Student Visa Statement of Purpose checkout amount is misconfigured." }, { status: 500 });
  }

  const reference = newCheckoutReference();
  await createSopStudentVisaOrder({ reference, email: session.email });
  const callbackUrl = checkoutCallbackUrl(req, sopStudentVisaCallbackPath());
  const initialized = await initializePaystackCharge({
    email: session.email,
    amountKobo: 1_000_000,
    callbackUrl,
    reference,
    customFields: [{ display_name: "Service", variable_name: "service_code", value: SOP_STUDENT_VISA_SERVICE.code }],
    metadata: {
      service_code: SOP_STUDENT_VISA_SERVICE.code,
      amountNaira: 10000,
      amountKobo: 1_000_000,
    },
  });

  if ("error" in initialized) {
    const status = initialized.retryable ? 503 : 502;
    return NextResponse.json(
      { error: initialized.error, code: initialized.retryable ? "checkout_unavailable" : "checkout_failed" },
      { status }
    );
  }

  return NextResponse.json({
    ok: true,
    authorizationUrl: initialized.authorizationUrl,
    accessCode: initialized.accessCode,
    reference: initialized.reference,
    callbackUrl,
    amountKobo: 1_000_000,
    amountNaira: 10_000,
    serviceCode: SOP_STUDENT_VISA_SERVICE.code,
  });
}
