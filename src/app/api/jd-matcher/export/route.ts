import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { jdMatchReportToText } from "@/lib/jd-matcher";
import { loginRequiredResponse, matcherDisabledResponse } from "@/lib/jd-matcher-http";
import { latestMatcherReport, loadServiceOrder } from "@/lib/service-orders";
import { buildPlainPdfBuffer } from "@/lib/pdf-generator";
import { createDocxBuffer } from "@/lib/docx-builder";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const disabled = await matcherDisabledResponse();
  if (disabled) return disabled;

  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  let body: { reference?: string; format?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the matcher reference to download the report." }, { status: 400 });
  }

  const reference = (body.reference || "").trim();
  const order = await loadServiceOrder(reference);
  if (!order || order.email !== session.email) {
    return NextResponse.json({ error: "This matcher purchase was not found on your account." }, { status: 404 });
  }
  if (order.status !== "paid") {
    return NextResponse.json({ error: "Payment is required before this report can be downloaded.", code: "payment_required" }, { status: 402 });
  }
  const report = await latestMatcherReport(reference, session.email);
  if (!report) {
    return NextResponse.json({ error: "No matching report is available yet. Retry the analysis at no extra charge." }, { status: 409 });
  }

  const title = "Job Description CV Matching Report";
  const content = jdMatchReportToText(report, { reference, email: session.email });
  const format = body.format === "docx" ? "docx" : "pdf";
  if (format === "docx") {
    const buffer = await createDocxBuffer(title, content);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="jd-cv-matching-report.docx"`,
      },
    });
  }
  const buffer = buildPlainPdfBuffer(title, content);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="jd-cv-matching-report.pdf"`,
    },
  });
}
