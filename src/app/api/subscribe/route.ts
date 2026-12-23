import { NextRequest, NextResponse } from "next/server";
import { readPaidAccess } from "@/lib/payment";

export async function POST(req: NextRequest) {
  const access = readPaidAccess(req);
  if (!access) {
    return NextResponse.json(
      {
        error: "A confirmed Paystack payment is required before a subscription can be activated.",
        code: "payment_required",
      },
      { status: 402 }
    );
  }

  return NextResponse.json({
    success: true,
    plan: access.plan,
    email: access.email,
    expiresAt: new Date(access.exp).toISOString(),
    message: "Payment already verified. Downloads are unlocked for this pass.",
  });
}
