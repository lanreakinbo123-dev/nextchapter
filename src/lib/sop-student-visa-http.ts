import { NextResponse } from "next/server";

export function loginRequiredResponse() {
  return NextResponse.json(
    { error: "Log in or create an account before payment.", code: "login_required" },
    { status: 401 }
  );
}

export function sopStudentVisaCallbackPath(): string {
  return "/build/statement-of-purpose";
}
