import assert from "node:assert/strict";
import { SUPPORTING_STATEMENT_SERVICE, supportingStatementEnvOverride } from "../src/lib/config";
import {
  isSupportingStatementAmount,
  isSupportingStatementTransaction,
  planFromAmounts,
} from "../src/lib/payment";
import { missingSupportingStatementFields } from "../src/lib/supporting-statement";
import { isPassActive, passExpiresAt } from "../src/lib/supporting-statement-orders";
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

function fakeOrder(paidAt: Date | null, status: ServiceOrder["status"] = "paid"): ServiceOrder {
  return {
    id: 1,
    reference: "nc_test",
    email: "a@example.com",
    serviceCode: SUPPORTING_STATEMENT_SERVICE.code,
    amountKobo: 1_000_000,
    amountNaira: 10_000,
    currency: "NGN",
    status,
    priceSnapshot: { amountNaira: 10_000, amountKobo: 1_000_000, label: SUPPORTING_STATEMENT_SERVICE.label },
    payload: { cvText: "", jobDescription: "", cvFilename: "", cvHash: "", jdHash: "" },
    paystackReference: "nc_test",
    lastError: null,
    analysisCount: 0,
    paidAt,
    createdAt: new Date(),
  };
}

async function main() {
  assert.equal(SUPPORTING_STATEMENT_SERVICE.amountKobo, 1_000_000);
  assert.equal(SUPPORTING_STATEMENT_SERVICE.amountNaira, 10_000);
  assert.equal(SUPPORTING_STATEMENT_SERVICE.code, "supporting_statement_week");

  assert.equal(planFromAmounts(1_000_000, 1_000_000), null, "₦10,000 is never a weekly or monthly CV pass");
  assert.equal(planFromAmounts(1_025_000, 1_000_000), null, "supporting-statement amount plus fees is not a weekly pass");
  assert.equal(planFromAmounts(500_000, 500_000), "weekly");
  assert.equal(planFromAmounts(2_000_000, 2_000_000), "monthly");
  assert.equal(planFromAmounts(200_000, 200_000), null);
  assert.equal(isSupportingStatementAmount(1_000_000), true);
  assert.equal(isSupportingStatementAmount(500_000), false);
  assert.equal(isSupportingStatementTransaction({ amount: 1_000_000, requested_amount: 1_000_000 }), true);
  assert.equal(
    isSupportingStatementTransaction({ amount: 500_000, requested_amount: 500_000, metadata: { service_code: "supporting_statement_week" } }),
    true
  );

  withEnv("FEATURE_SUPPORTING_STATEMENT", undefined, () => {
    assert.equal(supportingStatementEnvOverride(), null);
  });
  withEnv("FEATURE_SUPPORTING_STATEMENT", "false", () => {
    assert.equal(supportingStatementEnvOverride(), false);
  });

  assert.equal(
    missingSupportingStatementFields({
      fullName: "Amaka Okonkwo",
      jobTitle: "Programme Officer",
      jobDescription: "Support community programmes and prepare reports.",
      experience: "NYSC programme assistant preparing weekly reports.",
    }),
    null
  );
  assert.match(
    missingSupportingStatementFields({
      fullName: "Amaka Okonkwo",
      jobTitle: "Programme Officer",
      experience: "NYSC",
    }) || "",
    /job description or the person specification/i
  );

  const paidAt = new Date();
  assert.equal(isPassActive(fakeOrder(paidAt)), true);
  assert.ok(passExpiresAt(paidAt).getTime() - paidAt.getTime() === 7 * 24 * 60 * 60 * 1000);
  assert.equal(isPassActive(fakeOrder(new Date(Date.now() - 8 * 24 * 60 * 60 * 1000))), false);

  console.log("All Phase 3 unit checks passed.");
}

main().catch((err) => {
  console.error("FAIL ", err);
  process.exit(1);
});
