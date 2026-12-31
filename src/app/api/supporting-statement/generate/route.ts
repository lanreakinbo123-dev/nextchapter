import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { DocumentParseError, parseUploadedDocument } from "@/lib/parse-document";
import { generateSupportingStatement, missingSupportingStatementFields } from "@/lib/supporting-statement";
import { loginRequiredResponse, supportingStatementDisabledResponse } from "@/lib/supporting-statement-http";
import {
  isPassActive,
  latestPaidSupportingStatementPass,
  saveSupportingStatement,
} from "@/lib/supporting-statement-orders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const disabled = await supportingStatementDisabledResponse();
  if (disabled) return disabled;

  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  const pass = await latestPaidSupportingStatementPass(session.email);
  if (!isPassActive(pass)) {
    return NextResponse.json(
      { error: "An active ₦10,000 7-day Supporting Statement pass is required to generate.", code: "payment_required" },
      { status: 402 }
    );
  }

  try {
    const form = await req.formData();
    let cvText = "";
    const file = form.get("file");
    if (file && typeof file !== "string") {
      const blob = file as File;
      const buffer = Buffer.from(await blob.arrayBuffer());
      const parsed = await parseUploadedDocument({ name: blob.name || "cv.pdf", type: blob.type, buffer });
      cvText = parsed.text.slice(0, 20_000);
    }

    const input = {
      fullName: String(form.get("fullName") || "").trim().slice(0, 120),
      jobTitle: String(form.get("jobTitle") || "").trim().slice(0, 160),
      organisation: String(form.get("organisation") || "").trim().slice(0, 160),
      jobDescription: String(form.get("jobDescription") || "").trim().slice(0, 12_000),
      personSpecification: String(form.get("personSpecification") || "").trim().slice(0, 12_000),
      experience: String(form.get("experience") || "").trim().slice(0, 12_000),
      qualifications: String(form.get("qualifications") || "").trim().slice(0, 6_000),
      cvText,
    };
    const missing = missingSupportingStatementFields(input);
    if (missing) return NextResponse.json({ error: missing }, { status: 400 });

    const content = await generateSupportingStatement(input);
    const saved = await saveSupportingStatement({
      email: session.email,
      title: `${input.fullName} - Supporting Statement for ${input.jobTitle}`,
      jobTitle: input.jobTitle,
      organisation: input.organisation,
      template: String(form.get("template") || "clean"),
      content,
      payload: input,
    });

    return NextResponse.json({ ok: true, statement: saved });
  } catch (err) {
    const parseError = err instanceof DocumentParseError ? err : null;
    return NextResponse.json(
      {
        error: parseError?.message || "Payment succeeded, but the supporting statement could not be generated. Retry at no extra charge.",
        code: parseError?.code || "generation_failed",
      },
      { status: parseError?.status || 502 }
    );
  }
}
