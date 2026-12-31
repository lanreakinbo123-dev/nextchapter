import { NextResponse } from "next/server";
import { getAtsRateLimit, getInterviewRateLimit, getUploadMaxBytes, isFreeAiEnabled, LINKEDIN_OPTIMISER_SERVICE, SOP_STUDENT_VISA_SERVICE } from "@/lib/config";
import { readServiceSettingInt } from "@/lib/phase1-db";
import { isLinkedInOptimiserEnabled } from "@/lib/phase4-db";
export const dynamic = "force-dynamic";

export async function GET() {
  const ats = getAtsRateLimit();
  const interview = getInterviewRateLimit();
  return NextResponse.json({
    atsChecker: true,
    interviewPreparation: true,
    freeAiEnabled: isFreeAiEnabled(),
    uploadMaxBytes: getUploadMaxBytes(),
    atsRateLimit: await readServiceSettingInt("ats_rate_limit", ats.limit),
    interviewRateLimit: await readServiceSettingInt("interview_rate_limit", interview.limit),
    supportingStatement: false,
    sopStudentVisa: true,
    sopStudentVisaPriceNaira: SOP_STUDENT_VISA_SERVICE.amountNaira,
    linkedInOptimiser: await isLinkedInOptimiserEnabled(),
    linkedInOptimiserPriceNaira: LINKEDIN_OPTIMISER_SERVICE.amountNaira,
  });
}
