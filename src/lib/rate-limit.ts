import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { pool } from "@/db";
import { ensurePhase1Tables, readServiceSettingInt } from "@/lib/phase1-db";

export const VISITOR_COOKIE = "nc_visitor";

const memoryHits = new Map<string, { count: number; resetAt: number }>();

export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export function readVisitorId(req: NextRequest): string {
  const existing = req.cookies.get(VISITOR_COOKIE)?.value?.trim();
  if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) return existing;
  return "";
}

export function newVisitorId(): string {
  return randomBytes(16).toString("hex");
}

export function applyVisitorCookie(res: NextResponse, visitorId: string): void {
  res.cookies.set({
    name: VISITOR_COOKIE,
    value: visitorId,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

function windowStart(windowMs: number): Date {
  const now = Date.now();
  return new Date(Math.floor(now / windowMs) * windowMs);
}

function memoryLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const current = memoryHits.get(key);
  if (!current || now > current.resetAt) {
    memoryHits.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}

async function dbCount(bucketKey: string, serviceCode: string, start: Date): Promise<number> {
  const result = await pool.query(
    `INSERT INTO usage_limits (bucket_key, service_code, window_start, hit_count)
     VALUES ($1, $2, $3, 1)
     ON CONFLICT (bucket_key, service_code, window_start)
     DO UPDATE SET hit_count = usage_limits.hit_count + 1
     RETURNING hit_count`,
    [bucketKey, serviceCode, start.toISOString()]
  );
  return Number(result.rows[0]?.hit_count || 0);
}

export async function consumeRateLimit(input: {
  req: NextRequest;
  serviceCode: string;
  settingKey: string;
  defaultLimit: number;
  windowMs: number;
}): Promise<{ limited: boolean; visitorId: string; remaining: number }> {
  const visitorId = readVisitorId(input.req) || newVisitorId();
  const ip = clientIp(input.req);
  const limit = await readServiceSettingInt(input.settingKey, input.defaultLimit);
  const start = windowStart(input.windowMs);

  try {
    await ensurePhase1Tables();
    const visitorCount = await dbCount(`visitor:${visitorId}`, input.serviceCode, start);
    const ipCount = await dbCount(`ip:${ip}`, input.serviceCode, start);
    const used = Math.max(visitorCount, ipCount);
    return { limited: used > limit, visitorId, remaining: Math.max(0, limit - used) };
  } catch {
    const visitorLimited = memoryLimited(`visitor:${visitorId}:${input.serviceCode}`, limit, input.windowMs);
    const ipLimited = memoryLimited(`ip:${ip}:${input.serviceCode}`, limit, input.windowMs);
    return { limited: visitorLimited || ipLimited, visitorId, remaining: 0 };
  }
}

export function rateLimitResponse(message = "Too many free requests. Please wait and try again.") {
  return NextResponse.json({ error: message, code: "rate_limited" }, { status: 429 });
}
