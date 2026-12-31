import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { buildPlainPdfBuffer } from "@/lib/pdf-generator";
import { createDocxBuffer } from "@/lib/docx-builder";
import { linkedInDisabledResponse, loginRequiredResponse } from "@/lib/linkedin-optimiser-http";
import { isPassActive, latestPaidLinkedInPass, loadLinkedInOptimisation } from "@/lib/linkedin-optimiser-orders";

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
      {
        error: "This LinkedIn pass has expired. You can still open and edit saved optimisations, but downloads stay locked until you pay again.",
        code: "download_locked",
      },
      { status: 402 }
    );
  }

  let body: { id?: number; format?: string; content?: string; title?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the LinkedIn optimisation to download." }, { status: 400 });
  }

  let content = body.content || "";
  let title = body.title || "LinkedIn Profile Optimisation";
  if (body.id) {
    const saved = await loadLinkedInOptimisation(body.id, session.email);
    if (!saved) return NextResponse.json({ error: "That LinkedIn optimisation was not found on your account." }, { status: 404 });
    content = saved.content;
    title = saved.title;
  }
  if (!content.trim()) {
    return NextResponse.json({ error: "Generate or open a LinkedIn optimisation before downloading." }, { status: 400 });
  }

  const format = body.format === "docx" ? "docx" : "pdf";
  if (format === "docx") {
    const buffer = await createDocxBuffer(title, content);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="linkedin-profile-optimisation.docx"`,
      },
    });
  }
  const buffer = buildPlainPdfBuffer(title, content);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="linkedin-profile-optimisation.pdf"`,
    },
  });
}
