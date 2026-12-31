import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { LINKEDIN_OPTIMISER_SERVICE } from "@/lib/config";
import {
  checkoutCallbackUrl,
  initializePaystackCharge,
  isPaystackConfigured,
  newCheckoutReference,
} from "@/lib/payment";
import { createLinkedInOrder } from "@/lib/linkedin-optimiser-orders";
import { linkedInCallbackPath, linkedInDisabledResponse, loginRequiredResponse } from "@/lib/linkedin-optimiser-http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const disabled = await linkedInDisabledResponse();
  if (disabled) return disabled;

  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  if (!isPaystackConfigured()) {
    return NextResponse.json(
      { error: "Paystack checkout is not configured on the server yet.", code: "checkout_unavailable" },
      { status: 503 }
    );
  }
  if (LINKEDIN_OPTIMISER_SERVICE.amountKobo !== 500_000) {
    return NextResponse.json({ error: "LinkedIn checkout amount is misconfigured." }, { status: 500 });
  }

  const reference = newCheckoutReference();
  await createLinkedInOrder({ reference, email: session.email });
  const callbackUrl = checkoutCallbackUrl(req, linkedInCallbackPath());
  const initialized = await initializePaystackCharge({
    email: session.email,
    amountKobo: 500_000,
    callbackUrl,
    reference,
    customFields: [
      { display_name: "Service", variable_name: "service_code", value: LINKEDIN_OPTIMISER_SERVICE.code },
    ],
    metadata: {
      service_code: LINKEDIN_OPTIMISER_SERVICE.code,
      amountNaira: 5000,
      amountKobo: 500_000,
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
    amountKobo: 500_000,
    amountNaira: 5_000,
    serviceCode: LINKEDIN_OPTIMISER_SERVICE.code,
  });
}
