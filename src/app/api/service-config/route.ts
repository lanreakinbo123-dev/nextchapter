import { NextResponse } from "next/server";
import { getAtsRateLimit, getInterviewRateLimit, getUploadMaxBytes, isFreeAiEnabled, JD_MATCHER_SERVICE, LINKEDIN_OPTIMISER_SERVICE, SUPPORTING_STATEMENT_SERVICE } from "@/lib/config";
import { readServiceSettingInt } from "@/lib/phase1-db";
import { isJdMatcherEnabled } from "@/lib/phase2-db";
import { isSupportingStatementEnabled } from "@/lib/phase3-db";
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
    jdMatcher: await isJdMatcherEnabled(),
    jdMatcherPriceNaira: JD_MATCHER_SERVICE.amountNaira,
    supportingStatement: await isSupportingStatementEnabled(),
    supportingStatementPriceNaira: SUPPORTING_STATEMENT_SERVICE.amountNaira,
    linkedInOptimiser: await isLinkedInOptimiserEnabled(),
    linkedInOptimiserPriceNaira: LINKEDIN_OPTIMISER_SERVICE.amountNaira,
  });
}
