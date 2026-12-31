import { NextRequest, NextResponse } from "next/server";
import { analyseCvText, enrichAtsReport } from "@/lib/ats-checker";
import { DocumentParseError, fileFromFormData, parseUploadedDocument } from "@/lib/parse-document";
import { applyVisitorCookie, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getAtsRateLimit, SERVICE_CODES } from "@/lib/config";
import { pool } from "@/db";
import { ensurePhase1Tables } from "@/lib/phase1-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const limits = getAtsRateLimit();
  const rate = await consumeRateLimit({
    req,
    serviceCode: SERVICE_CODES.atsChecker,
    settingKey: "ats_rate_limit",
    defaultLimit: limits.limit,
    windowMs: limits.windowMs,
  });
  if (rate.limited) {
    const res = rateLimitResponse("Too many free CV checks. Please wait and try again.");
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }

  try {
    const form = await req.formData();
    const targetRole = String(form.get("targetRole") || "").trim().slice(0, 120);
    const file = await fileFromFormData(form);
    const parsed = await parseUploadedDocument(file);
    const base = analyseCvText(parsed.text, targetRole);
    const report = await enrichAtsReport(base, parsed.text, targetRole);

    try {
      await ensurePhase1Tables();
      await pool.query(
        `INSERT INTO ats_reports (visitor_id, score, report_json) VALUES ($1, $2, $3)`,
        [rate.visitorId, report.score, JSON.stringify({ score: report.score, missingSections: report.missingSections })]
      );
    } catch {
      /* reporting is optional */
    }

    const res = NextResponse.json({
      ok: true,
      filename: parsed.filename,
      ...report,
    });
    applyVisitorCookie(res, rate.visitorId);
    return res;
  } catch (err) {
    const parseError = err instanceof DocumentParseError ? err : null;
    if (!parseError) {
      console.error("ATS check failed:", err instanceof Error ? err.message : "unknown");
    }
    const res = NextResponse.json(
      { error: parseError?.message || "Could not check that CV. Please try again.", code: parseError?.code || "ats_failed" },
      { status: parseError?.status || 500 }
    );
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }
}
