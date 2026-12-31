import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { JD_MATCHER_SERVICE } from "@/lib/config";
import { DocumentParseError, fileFromFormData, parseUploadedDocument } from "@/lib/parse-document";
import {
  checkoutCallbackUrl,
  initializePaystackCharge,
  isPaystackConfigured,
  newCheckoutReference,
} from "@/lib/payment";
import { createMatcherOrder } from "@/lib/service-orders";
import { loginRequiredResponse, matcherCallbackPath, matcherDisabledResponse } from "@/lib/jd-matcher-http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const disabled = await matcherDisabledResponse();
  if (disabled) return disabled;

  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  if (!isPaystackConfigured()) {
    return NextResponse.json(
      { error: "Paystack checkout is not configured on the server yet.", code: "checkout_unavailable" },
      { status: 503 }
    );
  }

  try {
    const form = await req.formData();
    const jobDescription = String(form.get("jobDescription") || "").trim();
    if (jobDescription.length < 40) {
      return NextResponse.json({ error: "Paste the job description. It is the only job input needed." }, { status: 400 });
    }
    const file = await fileFromFormData(form);
    const parsed = await parseUploadedDocument(file);
    const reference = newCheckoutReference();
    await createMatcherOrder({
      reference,
      email: session.email,
      cvText: parsed.text.slice(0, 20_000),
      jobDescription: jobDescription.slice(0, 20_000),
      cvFilename: parsed.filename,
    });

    const callbackUrl = checkoutCallbackUrl(req, matcherCallbackPath());
    if (JD_MATCHER_SERVICE.amountKobo !== 200_000) {
      return NextResponse.json({ error: "Matcher checkout amount is misconfigured." }, { status: 500 });
    }

    const initialized = await initializePaystackCharge({
      email: session.email,
      amountKobo: 200_000,
      callbackUrl,
      reference,
      customFields: [
        { display_name: "Service", variable_name: "service_code", value: JD_MATCHER_SERVICE.code },
      ],
      metadata: {
        service_code: JD_MATCHER_SERVICE.code,
        amountNaira: 2000,
        amountKobo: 200_000,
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
      amountKobo: JD_MATCHER_SERVICE.amountKobo,
      amountNaira: JD_MATCHER_SERVICE.amountNaira,
      serviceCode: JD_MATCHER_SERVICE.code,
    });
  } catch (err) {
    const parseError = err instanceof DocumentParseError ? err : null;
    return NextResponse.json(
      { error: parseError?.message || "Could not start matcher checkout. Please try again.", code: parseError?.code || "checkout_failed" },
      { status: parseError?.status || 500 }
    );
  }
}
