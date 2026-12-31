import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { DocumentParseError, parseUploadedDocument } from "@/lib/parse-document";
import { generateLinkedInOptimisation, linkedInOptimisationToText, missingLinkedInOptimiserFields } from "@/lib/linkedin-optimiser";
import { linkedInDisabledResponse, loginRequiredResponse } from "@/lib/linkedin-optimiser-http";
import { isPassActive, latestPaidLinkedInPass, saveLinkedInOptimisation } from "@/lib/linkedin-optimiser-orders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const disabled = await linkedInDisabledResponse();
  if (disabled) return disabled;
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  const pass = await latestPaidLinkedInPass(session.email);
  if (!isPassActive(pass)) {
    return NextResponse.json(
      { error: "An active ₦5,000 7-day LinkedIn pass is required to generate.", code: "payment_required" },
      { status: 402 }
    );
  }

  try {
    const form = await req.formData();
    if (String(form.get("password") || form.get("linkedinPassword") || "").trim()) {
      return NextResponse.json({ error: "Never enter a LinkedIn password. Paste profile text or upload a CV instead." }, { status: 400 });
    }
    let cvText = "";
    const file = form.get("file");
    if (file && typeof file !== "string") {
      const blob = file as File;
      const buffer = Buffer.from(await blob.arrayBuffer());
      const parsed = await parseUploadedDocument({ name: blob.name || "cv.pdf", type: blob.type, buffer });
      cvText = parsed.text.slice(0, 20_000);
    }
    const input = {
      profileText: String(form.get("profileText") || "").trim().slice(0, 12_000),
      experience: String(form.get("experience") || "").trim().slice(0, 12_000),
      cvText,
    };
    const missing = missingLinkedInOptimiserFields(input);
    if (missing) return NextResponse.json({ error: missing }, { status: 400 });

    const pack = await generateLinkedInOptimisation(input);
    const saved = await saveLinkedInOptimisation({
      email: session.email,
      title: pack.headline,
      content: linkedInOptimisationToText(pack),
      payload: { ...input, pack },
    });
    return NextResponse.json({ ok: true, pack, optimisation: saved });
  } catch (err) {
    const parseError = err instanceof DocumentParseError ? err : null;
    return NextResponse.json(
      {
        error: parseError?.message || "Payment succeeded, but the LinkedIn optimisation could not be generated. Retry at no extra charge.",
        code: parseError?.code || "generation_failed",
      },
      { status: parseError?.status || 502 }
    );
  }
}
