import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { ensureAccountTables, readAccountSession } from "@/lib/account-auth";

export const dynamic = "force-dynamic";

const MAX_PAYLOAD_CHARS = 1_500_000;

function unauthorized() {
  return NextResponse.json({ error: "Log in with your email to see your documents." }, { status: 401 });
}

export async function GET(req: NextRequest) {
  const session = readAccountSession(req);
  if (!session) return unauthorized();

  try {
    await ensureAccountTables();
    const result = await pool.query(
      `SELECT id, document_type, title, template, updated_at
       FROM saved_drafts
       WHERE email = $1
       ORDER BY updated_at DESC`,
      [session.email]
    );
    return NextResponse.json({
      drafts: result.rows.map((row) => ({
        id: row.id,
        documentType: row.document_type,
        title: row.title,
        template: row.template,
        updatedAt: row.updated_at,
      })),
    });
  } catch (err) {
    console.error("Could not list drafts:", err);
    return NextResponse.json({ error: "Could not load your documents." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = readAccountSession(req);
  if (!session) return unauthorized();

  let body: {
    id?: number;
    documentType?: string;
    title?: string;
    template?: string;
    payload?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the document draft to save." }, { status: 400 });
  }

  const documentType = (body.documentType || "").trim();
  const title = (body.title || "Untitled document").trim().slice(0, 180);
  const template = (body.template || "").trim().slice(0, 40) || null;
  if (!["cv", "cover_letter", "personal_statement", "statement_of_purpose"].includes(documentType)) {
    return NextResponse.json({ error: "Choose a CV, cover letter, personal statement, or statement of purpose." }, { status: 400 });
  }

  const payload = JSON.stringify(body.payload ?? {});
  if (payload.length > MAX_PAYLOAD_CHARS) {
    return NextResponse.json({ error: "This document is too large to save." }, { status: 400 });
  }

  try {
    await ensureAccountTables();
    if (body.id) {
      const updated = await pool.query(
        `UPDATE saved_drafts
         SET document_type = $1, title = $2, template = $3, payload = $4, updated_at = NOW()
         WHERE id = $5 AND email = $6
         RETURNING id, updated_at`,
        [documentType, title, template, payload, body.id, session.email]
      );
      if (!updated.rowCount) {
        return NextResponse.json({ error: "That document was not found in your account." }, { status: 404 });
      }
      return NextResponse.json({ ok: true, id: updated.rows[0].id, updatedAt: updated.rows[0].updated_at });
    }

    const inserted = await pool.query(
      `INSERT INTO saved_drafts (email, document_type, title, template, payload)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, updated_at`,
      [session.email, documentType, title, template, payload]
    );
    return NextResponse.json({ ok: true, id: inserted.rows[0].id, updatedAt: inserted.rows[0].updated_at });
  } catch (err) {
    console.error("Could not save draft:", err);
    return NextResponse.json({ error: "Could not save your document." }, { status: 500 });
  }
}
