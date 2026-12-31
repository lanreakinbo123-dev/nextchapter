import { NextRequest, NextResponse } from "next/server";
import { generateInterviewPack } from "@/lib/interview-prep";
import { applyVisitorCookie, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getInterviewRateLimit, SERVICE_CODES } from "@/lib/config";
import { AiProviderError } from "@/lib/ai/providers";
import { pool } from "@/db";
import { ensurePhase1Tables } from "@/lib/phase1-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const limits = getInterviewRateLimit();
  const rate = await consumeRateLimit({
    req,
    serviceCode: SERVICE_CODES.interviewPrep,
    settingKey: "interview_rate_limit",
    defaultLimit: limits.limit,
    windowMs: limits.windowMs,
  });
  if (rate.limited) {
    const res = rateLimitResponse("Too many free interview packs. Please wait and try again.");
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }

  let body: { jobTitle?: string; company?: string; jobDescription?: string; experienceLevel?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Enter a job title to generate an interview pack." }, { status: 400 });
  }

  const jobTitle = (body.jobTitle || "").trim();
  if (!jobTitle) {
    return NextResponse.json({ error: "Job title is required." }, { status: 400 });
  }

  try {
    const pack = await generateInterviewPack({
      jobTitle: jobTitle.slice(0, 120),
      company: (body.company || "").trim().slice(0, 120),
      jobDescription: (body.jobDescription || "").trim().slice(0, 6000),
      experienceLevel: (body.experienceLevel || "").trim().slice(0, 40),
    });

    try {
      await ensurePhase1Tables();
      await pool.query(`INSERT INTO interview_packs (visitor_id, job_title, pack_json) VALUES ($1, $2, $3)`, [
        rate.visitorId,
        jobTitle.slice(0, 120),
        JSON.stringify({ jobTitle: pack.jobTitle, questionCount: pack.commonQuestions.length }),
      ]);
    } catch {
      /* reporting is optional */
    }

    const res = NextResponse.json({ ok: true, pack });
    applyVisitorCookie(res, rate.visitorId);
    return res;
  } catch (err) {
    const missingKey = err instanceof AiProviderError && (err.code === "missing_key" || err.code === "freeai_disabled" || err.code === "freeai_privacy");
    console.error("Interview prep failed:", {
      code: err instanceof AiProviderError ? err.code : "unknown",
      status: err instanceof AiProviderError ? err.status || null : null,
      type: err instanceof AiProviderError ? err.providerType || null : null,
      providerCode: err instanceof AiProviderError ? err.providerCode || null : null,
      param: err instanceof AiProviderError ? err.providerParam || null : null,
      message: err instanceof AiProviderError ? err.providerMessage || err.message : err instanceof Error ? err.message : "unknown",
    });
    const res = NextResponse.json(
      {
        error: missingKey
          ? "Interview preparation is not available until the server AI key is configured."
          : "Could not generate the interview pack. Please try again.",
        code: missingKey ? "ai_unavailable" : "interview_failed",
      },
      { status: missingKey ? 503 : 502 }
    );
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }
}
