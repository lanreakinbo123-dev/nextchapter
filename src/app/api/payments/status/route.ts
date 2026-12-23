import { NextRequest, NextResponse } from "next/server";
import { isPaystackConfigured, readPaidAccess } from "@/lib/payment";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const access = readPaidAccess(req);
  return NextResponse.json({
    paid: Boolean(access),
    plan: access?.plan || null,
    email: access?.email || null,
    expiresAt: access ? new Date(access.exp).toISOString() : null,
    verificationConfigured: isPaystackConfigured(),
  });
}
