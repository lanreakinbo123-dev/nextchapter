import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { createLetterDocx } from "@/lib/letter-docx";
import { buildLetterPdfBuffer } from "@/lib/letter-pdf";
import { isLetterTemplateId, type LetterData, type LetterTemplateId } from "@/lib/letter-templates";
import { loginRequiredResponse, supportingStatementDisabledResponse } from "@/lib/supporting-statement-http";
import { isPassActive, latestPaidSupportingStatementPass, loadSupportingStatement } from "@/lib/supporting-statement-orders";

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
      {
        error: "This Supporting Statement pass has expired. You can still open and edit saved statements, but downloads stay locked until you pay again.",
        code: "download_locked",
      },
      { status: 402 }
    );
  }

  let body: {
    id?: number;
    format?: string;
    template?: string;
    letterData?: LetterData;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the supporting statement to download." }, { status: 400 });
  }

  let content = body.letterData?.content || "";
  let fullName = body.letterData?.fullName || "Applicant";
  if (body.id) {
    const saved = await loadSupportingStatement(body.id, session.email);
    if (!saved) return NextResponse.json({ error: "That supporting statement was not found on your account." }, { status: 404 });
    content = saved.content;
    fullName = String((saved.payload.fullName as string) || fullName);
  }
  if (!content.trim()) {
    return NextResponse.json({ error: "Generate or open a supporting statement before downloading." }, { status: 400 });
  }

  const template: LetterTemplateId = isLetterTemplateId(body.template) ? body.template : "clean";
  const letterData: LetterData = {
    fullName,
    address: body.letterData?.address || "",
    phone: body.letterData?.phone || "",
    email: body.letterData?.email || session.email,
    content,
    documentType: "supporting_statement",
  };
  const format = body.format === "docx" ? "docx" : "pdf";
  if (format === "docx") {
    const buffer = await createLetterDocx(letterData, template);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="supporting-statement.docx"`,
      },
    });
  }
  const buffer = buildLetterPdfBuffer(letterData, template);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="supporting-statement.pdf"`,
    },
  });
}
