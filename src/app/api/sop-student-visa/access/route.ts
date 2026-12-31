import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { SOP_STUDENT_VISA_SERVICE } from "@/lib/config";
import { isPassActive, latestPaidSopStudentVisaPass, passExpiresAt } from "@/lib/sop-student-visa-orders";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = readAccountSession(req);
  if (!session) {
    return NextResponse.json({ active: false, loggedIn: false });
  }
  const pass = await latestPaidSopStudentVisaPass(session.email);
  return NextResponse.json({
    loggedIn: true,
    active: isPassActive(pass),
    serviceCode: SOP_STUDENT_VISA_SERVICE.code,
    expiresAt: pass?.paidAt ? passExpiresAt(pass.paidAt).toISOString() : null,
    reference: pass?.reference || null,
  });
}
