import { NextRequest, NextResponse } from "next/server";
import { ensureAccountTables, normalizeEmail, validEmail } from "@/lib/account-auth";
import { EmailNotConfiguredError, isEmailSendingConfigured, sendEmail } from "@/lib/email";
import {
  LOGIN_CODE_MAX_REQUESTS,
  LOGIN_CODE_TTL_MS,
  consumeLoginCode,
  countRecentLoginCodeRequests,
  generateLoginCode,
  hashLoginCode,
  replaceActiveLoginCode,
} from "@/lib/login-code";

export const dynamic = "force-dynamic";

const EMAIL_UNAVAILABLE =
  "Email codes are not available right now. Log in with your password, or try again later.";

export async function POST(req: NextRequest) {
  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Enter the email address that should receive the code." }, { status: 400 });
  }

  const email = normalizeEmail(body.email || "");
  if (!validEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  if (!isEmailSendingConfigured()) {
    return NextResponse.json({ error: EMAIL_UNAVAILABLE }, { status: 503 });
  }

  try {
    await ensureAccountTables();
    const recent = await countRecentLoginCodeRequests(email);
    if (recent >= LOGIN_CODE_MAX_REQUESTS) {
      return NextResponse.json(
        { error: "Too many codes were requested for that email. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const code = generateLoginCode();
    const expiresAt = new Date(Date.now() + LOGIN_CODE_TTL_MS);
    const codeId = await replaceActiveLoginCode(email, hashLoginCode(email, code), expiresAt);

    try {
      await sendEmail({
        to: email,
        subject: "Your Next Chapter login code",
        text: `Your Next Chapter login code is ${code}. It expires in 10 minutes and can be used once. If you did not ask for this, you can ignore this email.`,
        html: `<p>Your Next Chapter login code is <strong>${code}</strong>.</p><p>It expires in 10 minutes and can be used once. If you did not ask for this, you can ignore this email.</p>`,
      });
    } catch (err) {
      await consumeLoginCode(codeId);
      if (err instanceof EmailNotConfiguredError) {
        return NextResponse.json({ error: EMAIL_UNAVAILABLE }, { status: 503 });
      }
      console.error("Could not send login code:", err);
      return NextResponse.json(
        { error: "Could not send the login code. Log in with your password, or try again." },
        { status: 502 }
      );
    }
  } catch (err) {
    console.error("Could not create login code:", err);
    return NextResponse.json({ error: "Could not send the login code. Please try again." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message: "We sent a 6-digit code to that email. It expires in 10 minutes.",
  });
}
