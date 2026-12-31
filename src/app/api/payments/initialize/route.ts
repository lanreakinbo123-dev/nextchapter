import { NextRequest, NextResponse } from "next/server";
import {
  PLANS,
  checkoutCallbackUrl,
  initializePaystackTransaction,
  isPaystackConfigured,
  newCheckoutReference,
  type PlanId,
} from "@/lib/payment";
import { savePendingCheckout, type CheckoutFormat } from "@/lib/pending-checkout";
import { readAccountSession } from "@/lib/account-auth";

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

function asPlan(value: unknown): PlanId | null {
  return value === "weekly" || value === "monthly" ? value : null;
}

function asFormat(value: unknown): CheckoutFormat | null {
  return value === "pdf" || value === "docx" ? value : null;
}

export async function POST(req: NextRequest) {
  if (rateLimited(req)) {
    return NextResponse.json({ error: "Too many checkout attempts. Please wait a few minutes." }, { status: 429 });
  }

  let body: {
    plan?: string;
    email?: string;
    format?: string;
    documentType?: string;
    payload?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the plan, email, and document to start checkout." }, { status: 400 });
  }

  const session = readAccountSession(req);
  if (!session) {
    return NextResponse.json(
      { error: "Log in or create an account before payment.", code: "login_required" },
      { status: 401 }
    );
  }

  if (!isPaystackConfigured()) {
    return NextResponse.json(
      {
        error: "Paystack checkout is not configured on the server yet.",
        code: "checkout_unavailable",
      },
      { status: 503 }
    );
  }

  const plan = asPlan(body.plan);
  const email = (body.email || session.email || "").trim().toLowerCase();
  const format = asFormat(body.format);
  const documentType = typeof body.documentType === "string" ? body.documentType.slice(0, 40) : null;

  if (!plan) {
    return NextResponse.json({ error: "Choose the ₦5,000 weekly pass or the ₦20,000 monthly pass." }, { status: 400 });
  }
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter the email address you want on the Paystack receipt." }, { status: 400 });
  }

  const reference = newCheckoutReference();
  const callbackUrl = checkoutCallbackUrl(req);

  try {
    await savePendingCheckout({
      reference,
      email,
      plan,
      format,
      documentType,
      payload: body.payload ?? {},
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save the document for checkout.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const initialized = await initializePaystackTransaction({
    email,
    plan,
    callbackUrl,
    reference,
    metadata: {
      format,
      documentType,
      planLabel: PLANS[plan].label,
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
    amountKobo: PLANS[plan].amountKobo,
    plan,
  });
}
