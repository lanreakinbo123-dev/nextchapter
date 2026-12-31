import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { loginRequiredResponse, supportingStatementDisabledResponse } from "@/lib/supporting-statement-http";
import {
  isPassActive,
  latestPaidSupportingStatementPass,
  listSupportingStatementOrders,
  listSupportingStatements,
  loadSupportingStatement,
  passExpiresAt,
  saveSupportingStatement,
} from "@/lib/supporting-statement-orders";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const disabled = await supportingStatementDisabledResponse();
  if (disabled) return disabled;
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  const pass = await latestPaidSupportingStatementPass(session.email);
  const access = {
    active: isPassActive(pass),
    paidAt: pass?.paidAt?.toISOString() || null,
    expiresAt: pass?.paidAt ? passExpiresAt(pass.paidAt).toISOString() : null,
    reference: pass?.reference || null,
    amountNaira: pass?.amountNaira || null,
  };

  if (id) {
    const statement = await loadSupportingStatement(id, session.email);
    if (!statement) return NextResponse.json({ error: "That supporting statement was not found on your account." }, { status: 404 });
    return NextResponse.json({ ok: true, statement, access });
  }

  const [statements, orders] = await Promise.all([
    listSupportingStatements(session.email),
    listSupportingStatementOrders(session.email),
  ]);
  return NextResponse.json({
    ok: true,
    access,
    statements,
    orders: orders.map((order) => ({
      reference: order.reference,
      status: order.status,
      amountNaira: order.amountNaira,
      paidAt: order.paidAt?.toISOString() || null,
      expiresAt: order.paidAt ? passExpiresAt(order.paidAt).toISOString() : null,
    })),
  });
}

export async function POST(req: NextRequest) {
  const disabled = await supportingStatementDisabledResponse();
  if (disabled) return disabled;
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  let body: {
    id?: number;
    title?: string;
    jobTitle?: string;
    organisation?: string;
    template?: string;
    content?: string;
    payload?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the supporting statement to save." }, { status: 400 });
  }
  if (!body.content?.trim() || !body.jobTitle?.trim()) {
    return NextResponse.json({ error: "Save a supporting statement with a job title and content." }, { status: 400 });
  }

  const saved = await saveSupportingStatement({
    id: body.id,
    email: session.email,
    title: (body.title || `Supporting Statement for ${body.jobTitle}`).slice(0, 180),
    jobTitle: body.jobTitle.slice(0, 160),
    organisation: body.organisation,
    template: body.template,
    content: body.content,
    payload: body.payload ?? {},
  });
  return NextResponse.json({ ok: true, statement: saved });
}
