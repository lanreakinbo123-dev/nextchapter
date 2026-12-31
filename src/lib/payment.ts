import { createHmac, timingSafeEqual, randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const PAYSTACK_LINKS = {
  weekly: "https://paystack.shop/pay/20knk7t8-x",
  monthly: "https://paystack.shop/pay/sib3xbc6ly",
} as const;

/** Previous weekly list price. Still accepted while that pass is inside its 7-day window. */
export const LEGACY_WEEKLY_AMOUNT_KOBO = 700_000;

export const PLANS = {
  weekly: {
    id: "weekly" as const,
    amountKobo: 500_000,
    amountNaira: 5_000,
    durationMs: 7 * 24 * 60 * 60 * 1000,
    label: "Weekly Pass",
  },
  monthly: {
    id: "monthly" as const,
    amountKobo: 2_000_000,
    amountNaira: 20_000,
    durationMs: 30 * 24 * 60 * 60 * 1000,
    label: "Monthly Pro",
  },
};

export type PlanId = keyof typeof PLANS;

export const ACCESS_COOKIE = "nc_download_access";

export type PaidAccess = {
  email: string;
  plan: PlanId;
  reference: string;
  paidAt: number;
  exp: number;
};

type PaystackTransaction = {
  status?: string;
  reference?: string;
  amount?: number;
  requested_amount?: number;
  currency?: string;
  paid_at?: string;
  paidAt?: string;
  created_at?: string;
  customer?: { email?: string; id?: number; customer_code?: string };
  plan?: { amount?: number; interval?: string; name?: string } | string | null;
  plan_object?: { amount?: number; interval?: string; name?: string };
  metadata?: unknown;
};

export function getPaystackSecret(): string {
  // Use whichever Paystack secret the host already provides. Do not require a rename.
  const candidates = [
    process.env.PAYSTACK_SECRET_KEY,
    process.env.PAYSTACK_SECRET,
    process.env.PAYSTACK_LIVE_SECRET_KEY,
    process.env.PAYSTACK_SK,
  ];
  for (const value of candidates) {
    const trimmed = (value || "").trim();
    if (trimmed) return trimmed;
  }
  return "";
}

export function paystackApiBase(): string {
  return (process.env.PAYSTACK_API_BASE || "https://api.paystack.co").replace(/\/$/, "");
}

export function isPaystackConfigured(): boolean {
  return getPaystackSecret().length > 0;
}

function sessionSecret(): string {
  return (process.env.PAYMENT_SESSION_SECRET || "").trim() || getPaystackSecret();
}

function isWeeklyAmount(value: number): boolean {
  return value === PLANS.weekly.amountKobo || value === LEGACY_WEEKLY_AMOUNT_KOBO;
}

/** ₦2,000 matcher payments, including typical Paystack fees, stay below the ₦5,000 weekly pass. */
export const JD_MATCHER_AMOUNT_KOBO = 200_000;

export function isJdMatcherAmount(value: number): boolean {
  return value >= JD_MATCHER_AMOUNT_KOBO && value < PLANS.weekly.amountKobo;
}

/** ₦10,000 supporting-statement passes sit between the weekly and monthly CV passes. */
export const SUPPORTING_STATEMENT_AMOUNT_KOBO = 1_000_000;

export function isSupportingStatementAmount(value: number): boolean {
  return value >= SUPPORTING_STATEMENT_AMOUNT_KOBO && value < PLANS.monthly.amountKobo;
}

export function metadataServiceCode(tx: { metadata?: unknown } | null | undefined): string {
  const metadata = tx?.metadata;
  if (!metadata) return "";
  if (typeof metadata === "string") {
    try {
      const parsed = JSON.parse(metadata) as { service_code?: unknown; serviceCode?: unknown };
      return String(parsed.service_code || parsed.serviceCode || "").trim();
    } catch {
      return "";
    }
  }
  if (typeof metadata === "object") {
    const row = metadata as { service_code?: unknown; serviceCode?: unknown };
    return String(row.service_code || row.serviceCode || "").trim();
  }
  return "";
}

export function isJdMatcherTransaction(tx: {
  amount?: number;
  requested_amount?: number;
  metadata?: unknown;
} | null | undefined): boolean {
  if (!tx) return false;
  if (metadataServiceCode(tx) === "jd_cv_matcher") return true;
  const amounts = [tx.requested_amount, tx.amount].filter((n): n is number => typeof n === "number" && n > 0);
  return amounts.some((value) => isJdMatcherAmount(value));
}

export function isSupportingStatementTransaction(tx: {
  amount?: number;
  requested_amount?: number;
  metadata?: unknown;
} | null | undefined): boolean {
  if (!tx) return false;
  const serviceCode = metadataServiceCode(tx);
  if (serviceCode === "sop_student_visa_week") return false;
  if (serviceCode === "supporting_statement_week") return true;
  const amounts = [tx.requested_amount, tx.amount].filter((n): n is number => typeof n === "number" && n > 0);
  return amounts.some((value) => isSupportingStatementAmount(value));
}

/** Student Visa SoP and the old Supporting Statement pass are both ₦10,000. Decide by service_code only. */
export function isSopStudentVisaTransaction(tx: {
  metadata?: unknown;
} | null | undefined): boolean {
  return metadataServiceCode(tx) === "sop_student_visa_week";
}

/** LinkedIn and the CV Weekly Pass are both ₦5,000. Decide by service_code only. */
export function isLinkedInOptimiserTransaction(tx: {
  metadata?: unknown;
} | null | undefined): boolean {
  return metadataServiceCode(tx) === "linkedin_optimiser_week";
}

export function metadataPlan(tx: { metadata?: unknown } | null | undefined): string {
  const metadata = tx?.metadata;
  if (!metadata) return "";
  if (typeof metadata === "string") {
    try {
      const parsed = JSON.parse(metadata) as { plan?: unknown };
      return String(parsed.plan || "").trim();
    } catch {
      return "";
    }
  }
  if (typeof metadata === "object") {
    return String((metadata as { plan?: unknown }).plan || "").trim();
  }
  return "";
}

export function planFromAmounts(amount?: number | null, requestedAmount?: number | null): PlanId | null {
  const candidates = [requestedAmount, amount].filter((n): n is number => typeof n === "number" && n > 0);
  // Never treat a ₦2,000 matcher payment or a ₦10,000 supporting-statement pass as a CV plan.
  if (candidates.some((value) => isJdMatcherAmount(value) || isSupportingStatementAmount(value))) return null;
  for (const value of candidates) {
    if (value === PLANS.monthly.amountKobo) return "monthly";
    if (isWeeklyAmount(value)) return "weekly";
  }
  // Customer-paid Paystack fees can make `amount` slightly higher than the plan price.
  const basis = candidates[0];
  if (!basis) return null;
  if (isJdMatcherAmount(basis) || isSupportingStatementAmount(basis)) return null;
  if (basis >= PLANS.monthly.amountKobo && basis < Math.round(PLANS.monthly.amountKobo * 1.15)) {
    return "monthly";
  }
  // Current ₦5,000 weekly, previous ₦7,000 weekly, and Paystack fees on either.
  if (basis >= PLANS.weekly.amountKobo && basis < PLANS.monthly.amountKobo) {
    return "weekly";
  }
  return null;
}

function paidAtMs(tx: PaystackTransaction): number {
  const raw = tx.paid_at || tx.paidAt || tx.created_at;
  const parsed = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(parsed) ? parsed : Date.now();
}

export function accessFromTransaction(tx: PaystackTransaction): PaidAccess | { error: string } {
  if ((tx.status || "").toLowerCase() !== "success") {
    return { error: "Paystack has not confirmed this payment as successful." };
  }
  if ((tx.currency || "NGN").toUpperCase() !== "NGN") {
    return { error: "This payment is not in Nigerian Naira." };
  }
  if (isJdMatcherTransaction(tx)) {
    return { error: "This payment is for the Job Description CV Matcher, not a weekly or monthly pass." };
  }
  if (isSopStudentVisaTransaction(tx)) {
    return { error: "This payment is for the Student Visa Statement of Purpose, not a weekly or monthly pass." };
  }
  if (isSupportingStatementTransaction(tx)) {
    return { error: "This payment is for the Supporting Statement Generator, not a weekly or monthly pass." };
  }
  if (isLinkedInOptimiserTransaction(tx)) {
    return { error: "This payment is for the LinkedIn Profile Optimiser, not a weekly or monthly pass." };
  }
  const plan = planFromAmounts(tx.amount, tx.requested_amount);
  if (!plan) {
    return { error: "This payment does not match the ₦5,000 weekly or ₦20,000 monthly pass." };
  }
  const paidAt = paidAtMs(tx);
  const exp = paidAt + PLANS[plan].durationMs;
  if (Date.now() > exp) {
    return { error: `This ${PLANS[plan].label} has expired. Please pay again to download.` };
  }
  const reference = (tx.reference || "").trim();
  if (!reference) {
    return { error: "Paystack did not return a transaction reference." };
  }
  return {
    email: (tx.customer?.email || "").trim().toLowerCase(),
    plan,
    reference,
    paidAt,
    exp,
  };
}

async function paystackPost(path: string, body: Record<string, unknown>): Promise<{ ok: boolean; status: number; json: any }> {
  const secret = getPaystackSecret();
  const res = await fetch(`${paystackApiBase()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json };
}

export function checkoutCallbackUrl(req: NextRequest, path = "/"): string {
  const safePath = path.startsWith("/") ? path : `/${path}`;
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim();
  const protoHeader = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim();
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const proto = protoHeader || (local ? "http" : "https");
  if (host && (local || host.includes("nextchaptercv.com") || host.includes("localhost"))) {
    return `${proto}://${host}${safePath === "/" ? "/" : safePath}`;
  }
  if (host) return `${proto}://${host}${safePath === "/" ? "/" : safePath}`;
  return `https://nextchaptercv.com${safePath === "/" ? "/" : safePath}`;
}

export function newCheckoutReference(): string {
  return `nc_${Date.now()}_${randomBytes(8).toString("hex")}`;
}

export async function initializePaystackCharge(input: {
  email: string;
  amountKobo: number;
  callbackUrl: string;
  reference: string;
  metadata?: Record<string, unknown>;
  customFields?: Array<{ display_name: string; variable_name: string; value: string }>;
}): Promise<{ authorizationUrl: string; accessCode: string; reference: string } | { error: string; retryable?: boolean }> {
  if (!isPaystackConfigured()) {
    return { error: "Payment checkout is not configured on the server yet.", retryable: true };
  }
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { error: "Enter the email address you want on the Paystack receipt." };
  }
  if (!Number.isFinite(input.amountKobo) || input.amountKobo <= 0) {
    return { error: "The server could not determine the checkout amount." };
  }

  try {
    const { ok, status, json } = await paystackPost("/transaction/initialize", {
      email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: {
        custom_fields: input.customFields || [],
        ...(input.metadata || {}),
      },
    });
    if (status === 401 || status === 403) {
      return { error: "Paystack rejected the server secret key.", retryable: true };
    }
    if (!ok || !json?.status || !json?.data?.authorization_url) {
      if (status >= 500 || status === 0) {
        return { error: "Paystack could not start checkout. Please try again shortly.", retryable: true };
      }
      return { error: json?.message || "Paystack could not start checkout." };
    }
    return {
      authorizationUrl: String(json.data.authorization_url),
      accessCode: String(json.data.access_code || ""),
      reference: String(json.data.reference || input.reference),
    };
  } catch {
    return { error: "Paystack could not start checkout. Please try again shortly.", retryable: true };
  }
}

export async function initializePaystackTransaction(input: {
  email: string;
  plan: PlanId;
  callbackUrl: string;
  reference: string;
  metadata?: Record<string, unknown>;
}): Promise<{ authorizationUrl: string; accessCode: string; reference: string } | { error: string; retryable?: boolean }> {
  const plan = PLANS[input.plan];
  if (!plan) {
    return { error: "Choose the ₦5,000 weekly pass or the ₦20,000 monthly pass." };
  }
  return initializePaystackCharge({
    email: input.email,
    amountKobo: plan.amountKobo,
    callbackUrl: input.callbackUrl,
    reference: input.reference,
    customFields: [{ display_name: "Plan", variable_name: "plan", value: plan.label }],
    metadata: {
      plan: input.plan,
      service_code: input.plan,
      ...(input.metadata || {}),
    },
  });
}

async function paystackGet(path: string): Promise<{ ok: boolean; status: number; json: any }> {
  const secret = getPaystackSecret();
  const res = await fetch(`${paystackApiBase()}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json };
}

export async function verifyPaystackReference(reference: string): Promise<PaidAccess | { error: string; retryable?: boolean }> {
  if (!isPaystackConfigured()) {
    return {
      error: "Payment verification is not configured on the server yet.",
      retryable: true,
    };
  }
  const cleaned = reference.trim();
  if (!cleaned || cleaned.length > 120) {
    return { error: "Enter the transaction reference from your Paystack receipt." };
  }

  try {
    const { ok, status, json } = await paystackGet(`/transaction/verify/${encodeURIComponent(cleaned)}`);
    if (status === 401 || status === 403) {
      return { error: "Paystack rejected the server secret key.", retryable: true };
    }
    if (!ok || !json?.status || !json?.data) {
      if (status >= 500 || status === 0) {
        return { error: "Paystack could not be reached. Please try again shortly.", retryable: true };
      }
      return { error: "Paystack could not find that transaction reference." };
    }
    const tx = json.data as PaystackTransaction;
    const { isLinkedInOptimiserReference } = await import("@/lib/service-entitlements");
    if (await isLinkedInOptimiserReference(cleaned) || isLinkedInOptimiserTransaction(tx)) {
      return { error: "This payment is for the LinkedIn Profile Optimiser, not a weekly or monthly pass." };
    }
    return accessFromTransaction(tx);
  } catch {
    return { error: "Paystack could not be reached. Please try again shortly.", retryable: true };
  }
}

export async function fetchPaystackTransaction(
  reference: string
): Promise<PaystackTransaction | { error: string; retryable?: boolean }> {
  if (!isPaystackConfigured()) {
    return {
      error: "Payment verification is not configured on the server yet.",
      retryable: true,
    };
  }
  const cleaned = reference.trim();
  if (!cleaned || cleaned.length > 120) {
    return { error: "Enter the transaction reference from your Paystack receipt." };
  }
  try {
    const { ok, status, json } = await paystackGet(`/transaction/verify/${encodeURIComponent(cleaned)}`);
    if (status === 401 || status === 403) {
      return { error: "Paystack rejected the server secret key.", retryable: true };
    }
    if (!ok || !json?.status || !json?.data) {
      if (status >= 500 || status === 0) {
        return { error: "Paystack could not be reached. Please try again shortly.", retryable: true };
      }
      return { error: "Paystack could not find that transaction reference." };
    }
    return json.data as PaystackTransaction;
  } catch {
    return { error: "Paystack could not be reached. Please try again shortly.", retryable: true };
  }
}

async function newestValidAccess(transactions: PaystackTransaction[]): Promise<PaidAccess | null> {
  const { localServiceCodeForReference } = await import("@/lib/service-entitlements");
  const ranked = [...transactions].sort((a, b) => paidAtMs(b) - paidAtMs(a));
  for (const tx of ranked) {
    const reference = String(tx.reference || "").trim();
    const localCode = reference ? await localServiceCodeForReference(reference) : "";
    if (localCode === "linkedin_optimiser_week" || isLinkedInOptimiserTransaction(tx)) continue;
    const access = accessFromTransaction(tx);
    if (!("error" in access)) return access;
  }
  return null;
}

export async function findPaidAccessByEmail(email: string): Promise<PaidAccess | { error: string; retryable?: boolean }> {
  if (!isPaystackConfigured()) {
    return {
      error: "Payment verification is not configured on the server yet.",
      retryable: true,
    };
  }
  const cleaned = email.trim().toLowerCase();
  if (!cleaned || !cleaned.includes("@")) {
    return { error: "Enter the email address you used on the Paystack payment page." };
  }

  try {
    const customerRes = await paystackGet(`/customer/${encodeURIComponent(cleaned)}`);
    if (customerRes.status === 401 || customerRes.status === 403) {
      return { error: "Paystack rejected the server secret key.", retryable: true };
    }
    if (customerRes.status === 404 || !customerRes.json?.data) {
      return { error: "No Paystack customer was found for that email." };
    }
    if (!customerRes.ok) {
      return { error: "Paystack could not be reached. Please try again shortly.", retryable: true };
    }

    const customer = customerRes.json.data;
    const embedded: PaystackTransaction[] = Array.isArray(customer.transactions) ? customer.transactions : [];
    const fromEmbedded = await newestValidAccess(embedded);
    if (fromEmbedded) return fromEmbedded;

    const customerId = customer.id;
    if (customerId) {
      const listRes = await paystackGet(
        `/transaction?customer=${encodeURIComponent(String(customerId))}&status=success&perPage=50`
      );
      if (listRes.ok && Array.isArray(listRes.json?.data)) {
        const fromList = await newestValidAccess(listRes.json.data as PaystackTransaction[]);
        if (fromList) return fromList;
      }
    }

    const subscriptions = Array.isArray(customer.subscriptions) ? customer.subscriptions : [];
    for (const sub of subscriptions) {
      const status = String(sub?.status || "").toLowerCase();
      if (status && status !== "active" && status !== "non-renewing") continue;
      const amount = Number(sub?.amount || sub?.plan?.amount || 0);
      const plan = planFromAmounts(amount, amount);
      if (!plan) continue;
      const created = Date.parse(sub?.createdAt || sub?.created_at || "") || Date.now();
      const exp = created + PLANS[plan].durationMs;
      // Active Paystack subscriptions stay valid while Paystack still marks them active.
      if (status === "active" || Date.now() <= exp) {
        return {
          email: cleaned,
          plan,
          reference: String(sub?.subscription_code || sub?.email_token || `sub_${cleaned}`),
          paidAt: created,
          exp: status === "active" ? Date.now() + PLANS[plan].durationMs : exp,
        };
      }
    }

    return { error: "No successful Next Chapter payment was found for that email in the current pass window." };
  } catch {
    return { error: "Paystack could not be reached. Please try again shortly.", retryable: true };
  }
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

export function encodeAccessCookie(access: PaidAccess): string {
  const payload = Buffer.from(JSON.stringify(access), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeAccessCookie(value: string | undefined | null): PaidAccess | null {
  if (!value || !sessionSecret()) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as PaidAccess;
    if (!parsed?.plan || !PLANS[parsed.plan] || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readPaidAccess(req: NextRequest): PaidAccess | null {
  return decodeAccessCookie(req.cookies.get(ACCESS_COOKIE)?.value);
}

export function applyAccessCookie(res: NextResponse, access: PaidAccess): void {
  const maxAge = Math.max(60, Math.floor((access.exp - Date.now()) / 1000));
  res.cookies.set({
    name: ACCESS_COOKIE,
    value: encodeAccessCookie(access),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

export function paymentRequiredResponse(message = "Payment is required before this file can be downloaded.") {
  return NextResponse.json({ error: message, code: "payment_required" }, { status: 402 });
}

export function newExportToken(): string {
  return randomBytes(24).toString("hex");
}

export function verifyPaystackWebhookSignature(rawBody: string, headers: Headers): boolean {
  const secret = getPaystackSecret();
  if (!secret) return false;

  const legacy = headers.get("x-paystack-signature") || "";
  if (legacy) {
    const hash = createHmac("sha512", secret).update(rawBody).digest("hex");
    const a = Buffer.from(hash, "utf8");
    const b = Buffer.from(legacy, "utf8");
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }

  const modern = headers.get("paystack-signature") || "";
  const webhookSecret = (process.env.PAYSTACK_WEBHOOK_SECRET || "").trim();
  if (modern && webhookSecret) {
    const parts = Object.fromEntries(
      modern.split(",").map((part) => {
        const idx = part.indexOf("=");
        return idx === -1 ? [part, ""] : [part.slice(0, idx), part.slice(idx + 1)];
      })
    ) as Record<string, string>;
    const timestamp = parts.t;
    if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
    const signed = `${timestamp}.${rawBody}`;
    const expected = createHmac("sha512", webhookSecret).update(signed).digest("hex");
    const signatures = modern
      .split(",")
      .filter((part) => part.startsWith("v1="))
      .map((part) => part.slice(3).split(":").pop() || "");
    return signatures.some((sig) => {
      const a = Buffer.from(expected, "utf8");
      const b = Buffer.from(sig, "utf8");
      return a.length === b.length && timingSafeEqual(a, b);
    });
  }

  return false;
}
