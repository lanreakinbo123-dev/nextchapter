import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { JD_MATCHER_SERVICE } from "@/lib/config";
import { analyseJdMatch, enrichJdMatch } from "@/lib/jd-matcher";
import { loginRequiredResponse, matcherDisabledResponse } from "@/lib/jd-matcher-http";
import {
  fulfillMatcherPayment,
  latestMatcherReport,
  loadServiceOrder,
  recordMatcherGenerationFailure,
  regenerationState,
  saveMatcherReport,
} from "@/lib/service-orders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function runAnalysis(reference: string, email: string, regenerate: boolean) {
  const order = await loadServiceOrder(reference);
  if (!order || order.email !== email) {
    return NextResponse.json({ error: "This matcher purchase was not found on your account." }, { status: 404 });
  }
  if (order.status !== "paid") {
    return NextResponse.json({ error: "Payment is required before this analysis can run.", code: "payment_required" }, { status: 402 });
  }

  const existing = await latestMatcherReport(reference, email);
  if (existing && !regenerate) {
    return NextResponse.json({
      ok: true,
      paid: true,
      alreadyPaid: true,
      reference,
      report: existing,
      regeneration: regenerationState(order),
      receipt: {
        reference: order.reference,
        amountNaira: order.amountNaira,
        serviceCode: order.serviceCode,
        paidAt: order.paidAt?.toISOString() || null,
        label: JD_MATCHER_SERVICE.label,
      },
    });
  }

  const regen = regenerationState(order);
  if (!regen.allowed) {
    return NextResponse.json({ error: regen.reason || "Regeneration is not available.", report: existing, regeneration: regen }, { status: 429 });
  }

  try {
    const base = analyseJdMatch(order.payload.cvText, order.payload.jobDescription);
    const report = await enrichJdMatch(base, order.payload.cvText, order.payload.jobDescription);
    await saveMatcherReport(order, report);
    const latest = await loadServiceOrder(reference);
    return NextResponse.json({
      ok: true,
      paid: true,
      reference,
      report,
      regeneration: latest ? regenerationState(latest) : regen,
      receipt: {
        reference: order.reference,
        amountNaira: order.amountNaira,
        serviceCode: order.serviceCode,
        paidAt: order.paidAt?.toISOString() || null,
        label: JD_MATCHER_SERVICE.label,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Analysis failed";
    await recordMatcherGenerationFailure(reference, message);
    if (existing) {
      return NextResponse.json({
        ok: true,
        paid: true,
        reference,
        report: existing,
        recovery: "Payment succeeded, but a new analysis could not be completed. Your previous report is still available. You can retry at no extra charge.",
        regeneration: regen,
      });
    }
    return NextResponse.json(
      {
        error: "Payment succeeded, but the analysis could not be completed. Retry at no extra charge.",
        code: "generation_failed",
        paid: true,
        reference,
      },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  const disabled = await matcherDisabledResponse();
  if (disabled) return disabled;

  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  let body: { reference?: string; regenerate?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the Paystack reference to confirm this matcher payment." }, { status: 400 });
  }

  const reference = (body.reference || "").trim();
  if (!reference) {
    return NextResponse.json({ error: "Enter the transaction reference from your Paystack receipt." }, { status: 400 });
  }

  const order = await loadServiceOrder(reference);
  if (!order || order.email !== session.email) {
    return NextResponse.json({ error: "This matcher purchase was not found on your account." }, { status: 404 });
  }

  const fulfilled = await fulfillMatcherPayment(reference);
  if ("error" in fulfilled) {
    const status = fulfilled.retryable ? 503 : 402;
    return NextResponse.json({ error: fulfilled.error, code: fulfilled.retryable ? "verification_unavailable" : "payment_unconfirmed" }, { status });
  }

  return runAnalysis(reference, session.email, Boolean(body.regenerate));
}
