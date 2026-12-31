import { NextRequest, NextResponse } from "next/server";
import { generateCareerDocument, SopGenerationError } from "@/lib/ai-generator";
import { SOP_GENERATION_ERROR } from "@/lib/student-visa-sop";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { readAccountSession } from "@/lib/account-auth";
import { loginRequiredResponse } from "@/lib/sop-student-visa-http";
import { isPassActive, latestPaidSopStudentVisaPass, sopPassForEmailOrReference } from "@/lib/sop-student-visa-orders";
import { missingStudentVisaSopFields, studentVisaSopFromRequest } from "@/lib/student-visa-sop";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.documentType === "statement_of_purpose") {
      const sop = studentVisaSopFromRequest(body);
      const missing = missingStudentVisaSopFields(sop);
      if (missing.length) {
        return NextResponse.json({ error: `Missing required fields: ${missing.join(", ")}` }, { status: 400 });
      }
      const session = readAccountSession(req);
      if (!session) return loginRequiredResponse();
      const pass =
        (await sopPassForEmailOrReference({ email: session.email, reference: String(body.reference || "") })) ||
        (await latestPaidSopStudentVisaPass(session.email));
      if (!isPassActive(pass)) {
        return NextResponse.json(
          {
            error: "A ₦10,000 7-day Student Visa Statement of Purpose pass is required to generate.",
            code: "payment_required",
          },
          { status: 402 }
        );
      }

      try {
        const generated = await generateCareerDocument({
          documentType: "statement_of_purpose",
          fullName: sop.fullName,
          email: body.email,
          targetRole: sop.courseTitle,
          targetCompany: sop.university,
          programOrDegree: sop.courseTitle,
          university: sop.university,
          studentVisaSop: sop,
        });

        return NextResponse.json({
          success: true,
          ...generated,
          title: `${sop.fullName} - Statement of Purpose (Student Visa) for ${sop.university}`,
        });
      } catch (error) {
        if (error instanceof SopGenerationError) {
          return NextResponse.json(
            { error: SOP_GENERATION_ERROR, code: "sop_generation_unavailable", retryable: true },
            { status: 503 }
          );
        }
        throw error;
      }
    }

    const isStatement = body.documentType === "personal_statement";
    const personalStatementTarget = isStatement
      ? String(body.targetRole || body.programOrDegree || body.university || "").trim()
      : String(body.targetRole || "").trim();

    if (!body.documentType || !body.fullName || !personalStatementTarget) {
      return NextResponse.json(
        {
          error: isStatement
            ? "Missing required fields: fullName and a programme, university, or target are required"
            : "Missing required fields: documentType, fullName, and targetRole are required",
        },
        { status: 400 }
      );
    }

    const generated = await generateCareerDocument({
      documentType: body.documentType,
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      location: body.location,
      targetRole: personalStatementTarget,
      targetCompany: body.targetCompany,
      experienceLevel: body.experienceLevel,
      skills: body.skills,
      education: body.education,
      experienceDetails: body.experienceDetails,
      programOrDegree: body.programOrDegree,
      university: body.university,
      careerGoals: body.careerGoals,
      selectedProfile: body.selectedProfile,
      jobDescriptions: body.jobDescriptions,
      mode: body.mode,
      pastedCV: body.pastedCV,
      correctionNote: body.correctionNote,
    });

    let savedId: number | null = null;
    try {
      const [record] = await db
        .insert(documents)
        .values({
          documentType: body.documentType,
          fullName: body.fullName,
          email: body.email || null,
          targetRole: personalStatementTarget,
          targetCompany: body.targetCompany || null,
          experienceLevel: body.experienceLevel || "entry",
          content: generated.content,
          atsScore: generated.atsScore,
        })
        .returning({ id: documents.id });
      savedId = record?.id ?? null;
    } catch (dbErr) {
      console.warn("Could not persist to DB (will proceed with response):", dbErr);
    }

    return NextResponse.json({
      success: true,
      id: savedId,
      ...generated,
    });
  } catch (error) {
    console.error("API /api/generate error:", error);
    return NextResponse.json(
      { error: "Failed to generate document. Please try again." },
      { status: 500 }
    );
  }
}
