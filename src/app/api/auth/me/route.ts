import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { isGoogleAuthConfigured } from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = readAccountSession(req);
  return NextResponse.json({
    loggedIn: Boolean(session),
    email: session?.email || null,
    googleEnabled: isGoogleAuthConfigured(),
  });
}
