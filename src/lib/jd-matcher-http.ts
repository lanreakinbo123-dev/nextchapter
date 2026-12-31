import { NextRequest, NextResponse } from "next/server";
import { isJdMatcherEnabled } from "@/lib/phase2-db";

export async function matcherDisabledResponse(): Promise<NextResponse | null> {
  if (await isJdMatcherEnabled()) return null;
  return NextResponse.json(
    { error: "The Job Description CV Matcher is not available yet.", code: "service_disabled" },
    { status: 404 }
  );
}

export function loginRequiredResponse() {
  return NextResponse.json(
    { error: "Log in or create an account before payment.", code: "login_required" },
    { status: 401 }
  );
}

export function matcherCallbackPath(): string {
  return "/job-description-cv-matcher";
}

export function readMatcherReference(req: NextRequest): string {
  return (req.nextUrl.searchParams.get("reference") || "").trim();
}
