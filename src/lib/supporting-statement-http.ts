import { NextResponse } from "next/server";
import { isSupportingStatementEnabled } from "@/lib/phase3-db";

export async function supportingStatementDisabledResponse(): Promise<NextResponse | null> {
  if (await isSupportingStatementEnabled()) return null;
  return NextResponse.json(
    { error: "The Supporting Statement Generator is not available yet.", code: "service_disabled" },
    { status: 404 }
  );
}

export function loginRequiredResponse() {
  return NextResponse.json(
    { error: "Log in or create an account before payment.", code: "login_required" },
    { status: 401 }
  );
}

export function supportingStatementCallbackPath(): string {
  return "/supporting-statement-generator";
}
