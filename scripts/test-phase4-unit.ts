import assert from "node:assert/strict";
import { LINKEDIN_OPTIMISER_SERVICE, linkedInOptimiserEnvOverride } from "../src/lib/config";
import {
  accessFromTransaction,
  isLinkedInOptimiserTransaction,
  planFromAmounts,
} from "../src/lib/payment";
import { missingLinkedInOptimiserFields } from "../src/lib/linkedin-optimiser";
import { validateLinkedInOptimisation } from "../src/lib/ai/validate";
import { isPassActive, passExpiresAt } from "../src/lib/linkedin-optimiser-orders";
import type { ServiceOrder } from "../src/lib/service-orders";

function withEnv(name: string, value: string | undefined, fn: () => void) {
  const previous = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  try {
    fn();
  } finally {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  }
}

function fakeOrder(paidAt: Date | null): ServiceOrder {
  return {
    id: 1,
    reference: "nc_li",
    email: "a@example.com",
    serviceCode: LINKEDIN_OPTIMISER_SERVICE.code,
    amountKobo: 500_000,
    amountNaira: 5_000,
    currency: "NGN",
    status: "paid",
    priceSnapshot: { amountNaira: 5_000, amountKobo: 500_000, label: LINKEDIN_OPTIMISER_SERVICE.label },
    payload: { cvText: "", jobDescription: "", cvFilename: "", cvHash: "", jdHash: "" },
    paystackReference: "nc_li",
    lastError: null,
    analysisCount: 0,
    paidAt,
    createdAt: new Date(),
  };
}

async function main() {
  assert.equal(LINKEDIN_OPTIMISER_SERVICE.amountKobo, 500_000);
  assert.equal(LINKEDIN_OPTIMISER_SERVICE.code, "linkedin_optimiser_week");
  assert.equal(planFromAmounts(500_000, 500_000), "weekly", "amount alone still maps ₦5,000 to the CV weekly pass");

  const weeklyTx = {
    status: "success",
    reference: "nc_weekly",
    amount: 500_000,
    requested_amount: 500_000,
    currency: "NGN",
    paid_at: new Date().toISOString(),
    customer: { email: "weekly@example.com" },
    metadata: { plan: "weekly", service_code: "weekly" },
  };
  const linkedInTx = {
    ...weeklyTx,
    reference: "nc_linkedin",
    customer: { email: "linkedin@example.com" },
    metadata: { service_code: "linkedin_optimiser_week" },
  };
  const weeklyAccess = accessFromTransaction(weeklyTx);
  assert.equal("error" in weeklyAccess, false, "a ₦5,000 weekly service_code still grants the CV weekly pass");
  if (!("error" in weeklyAccess)) assert.equal(weeklyAccess.plan, "weekly");
  const linkedInAccess = accessFromTransaction(linkedInTx);
  assert.equal("error" in linkedInAccess, true, "a ₦5,000 LinkedIn service_code never grants the CV weekly pass");
  assert.equal(isLinkedInOptimiserTransaction(linkedInTx), true);
  assert.equal(isLinkedInOptimiserTransaction(weeklyTx), false);
  assert.equal(isLinkedInOptimiserTransaction({ metadata: {} }), false, "LinkedIn entitlement is never inferred from amount");

  withEnv("FEATURE_LINKEDIN_OPTIMISER", undefined, () => {
    assert.equal(linkedInOptimiserEnvOverride(), null);
  });
  withEnv("FEATURE_LINKEDIN_OPTIMISER", "false", () => {
    assert.equal(linkedInOptimiserEnvOverride(), false);
  });

  assert.equal(missingLinkedInOptimiserFields({ experience: "NYSC programme assistant" }), null);
  assert.match(missingLinkedInOptimiserFields({}) || "", /Never enter a LinkedIn password/);

  const pack = validateLinkedInOptimisation({
    headline: "Analyst",
    about: "About text",
    experience: [{ role: "NYSC", description: "Prepared reports" }],
    skills: ["Excel"],
    keywords: ["analysis"],
    achievements: ["[Add a real achievement]"],
    recommendations: ["Keep it factual"],
  });
  assert.equal(pack.headline, "Analyst");

  const paidAt = new Date();
  assert.equal(isPassActive(fakeOrder(paidAt)), true);
  assert.equal(passExpiresAt(paidAt).getTime() - paidAt.getTime(), 7 * 24 * 60 * 60 * 1000);
  assert.equal(isPassActive(fakeOrder(new Date(Date.now() - 8 * 24 * 60 * 60 * 1000))), false);

  console.log("All Phase 4 unit checks passed.");
}

main().catch((err) => {
  console.error("FAIL ", err);
  process.exit(1);
});
