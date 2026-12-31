import { NextRequest, NextResponse } from "next/server";
import { sendEmail, isEmailSendingConfigured } from "@/lib/email";
import { applyVisitorCookie, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getAtsRateLimit, SERVICE_CODES } from "@/lib/config";
import { ATS_DISCLAIMER } from "@/lib/free-tool-copy";

export const dynamic = "force-dynamic";

function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(req: NextRequest) {
  const limits = getAtsRateLimit();
  const rate = await consumeRateLimit({
    req,
    serviceCode: `${SERVICE_CODES.atsChecker}_email`,
    settingKey: "ats_rate_limit",
    defaultLimit: limits.limit,
    windowMs: limits.windowMs,
  });
  if (rate.limited) {
    const res = rateLimitResponse();
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }

  let body: { email?: string; score?: number; recommendations?: string[]; findings?: Array<{ issue?: string }> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the email address and report summary." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  if (!validEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!isEmailSendingConfigured()) {
    const res = NextResponse.json(
      { error: "Email sending is not configured on the server yet. You can still read the report on this page.", code: "email_unavailable" },
      { status: 503 }
    );
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }

  const score = typeof body.score === "number" ? Math.max(0, Math.min(100, Math.round(body.score))) : null;
  const recommendations = Array.isArray(body.recommendations) ? body.recommendations.slice(0, 8).map(String) : [];
  const findings = Array.isArray(body.findings) ? body.findings.slice(0, 8).map((item) => String(item.issue || "")).filter(Boolean) : [];

  try {
    await sendEmail({
      to: email,
      subject: "Your Next Chapter ATS CV check",
      text: [
        "Your free ATS CV check from Next Chapter",
        score !== null ? `Estimated ATS readiness score: ${score}/100` : "",
        ATS_DISCLAIMER,
        "",
        "Findings:",
        ...findings.map((item) => `- ${item}`),
        "",
        "Recommendations:",
        ...recommendations.map((item) => `- ${item}`),
        "",
        "Create a professional CV: https://nextchaptercv.com/build/cv",
      ]
        .filter(Boolean)
        .join("\n"),
      html: `<p>Your free ATS CV check from Next Chapter.</p>${
        score !== null ? `<p><strong>Estimated ATS readiness score:</strong> ${score}/100</p>` : ""
      }<p>${ATS_DISCLAIMER}</p><p><a href="https://nextchaptercv.com/build/cv">Create my professional CV</a></p>`,
    });
    const res = NextResponse.json({ ok: true });
    applyVisitorCookie(res, rate.visitorId);
    return res;
  } catch {
    const res = NextResponse.json({ error: "Could not send the report email. Please try again." }, { status: 502 });
    applyVisitorCookie(res, rate.visitorId);
    return res;
  }
}
