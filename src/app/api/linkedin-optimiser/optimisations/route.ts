import { NextRequest, NextResponse } from "next/server";
import { readAccountSession } from "@/lib/account-auth";
import { linkedInDisabledResponse, loginRequiredResponse } from "@/lib/linkedin-optimiser-http";
import {
  isPassActive,
  latestPaidLinkedInPass,
  listLinkedInOptimisations,
  listLinkedInOrders,
  loadLinkedInOptimisation,
  passExpiresAt,
  saveLinkedInOptimisation,
} from "@/lib/linkedin-optimiser-orders";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const disabled = await linkedInDisabledResponse();
  if (disabled) return disabled;
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  const pass = await latestPaidLinkedInPass(session.email);
  const access = {
    active: isPassActive(pass),
    paidAt: pass?.paidAt?.toISOString() || null,
    expiresAt: pass?.paidAt ? passExpiresAt(pass.paidAt).toISOString() : null,
    reference: pass?.reference || null,
    amountNaira: pass?.amountNaira || null,
  };
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (id) {
    const optimisation = await loadLinkedInOptimisation(id, session.email);
    if (!optimisation) return NextResponse.json({ error: "That LinkedIn optimisation was not found on your account." }, { status: 404 });
    return NextResponse.json({ ok: true, optimisation, access });
  }
  const [optimisations, orders] = await Promise.all([
    listLinkedInOptimisations(session.email),
    listLinkedInOrders(session.email),
  ]);
  return NextResponse.json({
    ok: true,
    access,
    optimisations,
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
  const disabled = await linkedInDisabledResponse();
  if (disabled) return disabled;
  const session = readAccountSession(req);
  if (!session) return loginRequiredResponse();

  let body: { id?: number; title?: string; content?: string; payload?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the LinkedIn optimisation to save." }, { status: 400 });
  }
  if (!body.content?.trim()) {
    return NextResponse.json({ error: "Save a LinkedIn optimisation with content." }, { status: 400 });
  }
  const saved = await saveLinkedInOptimisation({
    id: body.id,
    email: session.email,
    title: (body.title || "LinkedIn optimisation").slice(0, 180),
    content: body.content,
    payload: body.payload ?? {},
  });
  return NextResponse.json({ ok: true, optimisation: saved });
}
