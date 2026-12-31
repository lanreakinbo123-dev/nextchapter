import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { loginRequiredResponse, matcherDisabledResponse } from "@/lib/jd-matcher-http";
import { latestMatcherReport, listMatcherOrders, listMatcherReports, loadServiceOrder, regenerationState } from "@/lib/service-orders";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const disabled = await matcherDisabledResponse();
  if (disabled) return disabled;

  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  const reference = (req.nextUrl.searchParams.get("reference") || "").trim();
  if (reference) {
    const order = await loadServiceOrder(reference);
    if (!order || order.email !== session.email) {
      return NextResponse.json({ error: "This matcher purchase was not found on your account." }, { status: 404 });
    }
    const report = await latestMatcherReport(reference, session.email);
    return NextResponse.json({
      ok: true,
      order: {
        reference: order.reference,
        status: order.status,
        amountNaira: order.amountNaira,
        paidAt: order.paidAt?.toISOString() || null,
        analysisCount: order.analysisCount,
        lastError: order.lastError,
      },
      report,
      regeneration: regenerationState(order),
    });
  }

  const [orders, reports] = await Promise.all([listMatcherOrders(session.email), listMatcherReports(session.email)]);
  return NextResponse.json({
    ok: true,
    orders: orders.map((order) => ({
      reference: order.reference,
      status: order.status,
      amountNaira: order.amountNaira,
      paidAt: order.paidAt?.toISOString() || null,
      createdAt: order.createdAt.toISOString(),
      analysisCount: order.analysisCount,
    })),
    reports,
  });
}
