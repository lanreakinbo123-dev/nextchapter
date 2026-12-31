import { NextRequest, NextResponse } from "next/server";
import { DocumentParseError, fileFromFormData, parseUploadedDocument } from "@/lib/parse-document";
import { applyVisitorCookie, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getAtsRateLimit, SERVICE_CODES } from "@/lib/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const limits = getAtsRateLimit();
  const rate = await consumeRateLimit({
    req,
    serviceCode: `${SERVICE_CODES.atsChecker}_parse`,
    settingKey: "ats_rate_limit",
    defaultLimit: limits.limit,
    windowMs: limits.windowMs,
  });
  if (rate.limited) {
    const res = rateLimitResponse("Too many CV uploads. Please wait and try again.");
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }

  try {
    const form = await req.formData();
    const file = await fileFromFormData(form);
    const parsed = await parseUploadedDocument(file);
    const res = NextResponse.json({
      ok: true,
      filename: parsed.filename,
      extension: parsed.extension,
      text: parsed.text,
      charCount: parsed.charCount,
    });
    applyVisitorCookie(res, rate.visitorId);
    return res;
  } catch (err) {
    const parseError = err instanceof DocumentParseError ? err : null;
    const res = NextResponse.json(
      { error: parseError?.message || "Could not read that file.", code: parseError?.code || "parse_failed" },
      { status: parseError?.status || 400 }
    );
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }
}
