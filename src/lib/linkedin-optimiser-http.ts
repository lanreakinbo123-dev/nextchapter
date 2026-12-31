import { NextResponse } from "next/server";
import { isLinkedInOptimiserEnabled } from "@/lib/phase4-db";

export async function linkedInDisabledResponse(): Promise<NextResponse | null> {
  if (await isLinkedInOptimiserEnabled()) return null;
  return NextResponse.json(
    { error: "The LinkedIn Profile Optimiser is not available yet.", code: "service_disabled" },
    { status: 404 }
  );
}

export function loginRequiredResponse() {
  return NextResponse.json(
    { error: "Log in or create an account before payment.", code: "login_required" },
    { status: 401 }
  );
}

export function linkedInCallbackPath(): string {
  return "/linkedin-profile-optimiser";
}
