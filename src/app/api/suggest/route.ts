import { NextRequest, NextResponse } from "next/server";
import { applyVisitorCookie, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { generateSuggestions, isSuggestType, type SuggestInput } from "@/lib/suggest";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function readInput(body: Record<string, unknown>): SuggestInput | null {
  if (!isSuggestType(body.type)) return null;
  return {
    type: body.type,
    jobTitle: String(body.jobTitle || ""),
    employer: String(body.employer || ""),
    experienceLevel: String(body.experienceLevel || ""),
    workHistory: String(body.workHistory || ""),
    targetRole: String(body.targetRole || ""),
    targetCompany: String(body.targetCompany || ""),
    programme: String(body.programme || ""),
    university: String(body.university || ""),
    background: String(body.background || ""),
    fresh: Boolean(body.fresh),
  };
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Send a JSON suggestion request.", code: "invalid_json" }, { status: 400 });
  }

  const input = readInput(body);
  if (!input) {
    return NextResponse.json({ error: "Choose a valid suggestion type.", code: "invalid_type" }, { status: 400 });
  }

  const rate = await consumeRateLimit({
    req,
    serviceCode: "builder_suggest",
    settingKey: "suggest_rate_limit",
    defaultLimit: 40,
    windowMs: 60 * 60 * 1000,
  });
  if (rate.limited) {
    const res = rateLimitResponse("Too many suggestion requests. Please wait and try again.");
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }

  try {
    const payload = await generateSuggestions(input);
    const res = NextResponse.json({ ok: true, ...payload });
    applyVisitorCookie(res, rate.visitorId);
    return res;
  } catch {
    const res = NextResponse.json({ error: "Could not load suggestions. Please try again.", code: "suggest_failed" }, { status: 500 });
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }
}
