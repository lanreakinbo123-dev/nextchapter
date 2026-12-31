import { NextRequest, NextResponse } from "next/server";
import { interviewPackToText } from "@/lib/interview-prep";
import { validateInterviewPack } from "@/lib/ai/validate";
import { buildPlainPdfBuffer } from "@/lib/pdf-generator";
import { createDocxBuffer } from "@/lib/docx-builder";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: { pack?: unknown; format?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the interview pack to download." }, { status: 400 });
  }

  try {
    const pack = validateInterviewPack(body.pack, "Interview preparation");
    const title = `${pack.jobTitle} interview preparation`;
    const content = interviewPackToText(pack);
    const format = body.format === "docx" ? "docx" : "pdf";
    if (format === "docx") {
      const buffer = await createDocxBuffer(title, content);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="interview-preparation.docx"`,
        },
      });
    }
    const buffer = buildPlainPdfBuffer(title, content);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="interview-preparation.pdf"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not prepare that download." }, { status: 400 });
  }
}
