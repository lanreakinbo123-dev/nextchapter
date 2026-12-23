import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { ensureAccountTables, readAccountSession } from "@/lib/account-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = readAccountSession(req);
  if (!session) {
    return NextResponse.json({ error: "Log in with your email to open your documents." }, { status: 401 });
  }

  const { id } = await context.params;
  const draftId = Number(id);
  if (!Number.isInteger(draftId) || draftId <= 0) {
    return NextResponse.json({ error: "That document was not found." }, { status: 404 });
  }

  try {
    await ensureAccountTables();
    const result = await pool.query(
      `SELECT id, document_type, title, template, payload, updated_at
       FROM saved_drafts
       WHERE id = $1 AND email = $2`,
      [draftId, session.email]
    );
    if (!result.rowCount) {
      return NextResponse.json({ error: "That document was not found in your account." }, { status: 404 });
    }
    const row = result.rows[0];
    let payload: unknown = {};
    try {
      payload = JSON.parse(row.payload);
    } catch {
      payload = {};
    }
    return NextResponse.json({
      id: row.id,
      documentType: row.document_type,
      title: row.title,
      template: row.template,
      payload,
      updatedAt: row.updated_at,
    });
  } catch (err) {
    console.error("Could not open draft:", err);
    return NextResponse.json({ error: "Could not open that document." }, { status: 500 });
  }
}
