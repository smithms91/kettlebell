import assert from "node:assert/strict";
import test from "node:test";
import { billingCharge, formatChargeAmount } from "../src/billing/charges.ts";

const paid = {
  id: "in_123",
  created: 1_767_225_600,
  amount_paid: 1200,
  amount_due: 1200,
  currency: "usd",
  status: "paid",
  number: "INV-1",
  hosted_invoice_url: "https://invoice.stripe.com/i/acct",
};

test("billing charges keep only the signed-in owner's invoice fields", () => {
  assert.deepEqual(billingCharge(paid), {
    id: "in_123",
    created: "2026-01-01T00:00:00.000Z",
    amount: 1200,
    currency: "usd",
    status: "paid",
    number: "INV-1",
    url: "https://invoice.stripe.com/i/acct",
  });
  assert.equal(billingCharge({ ...paid, status: "open", amount_paid: 0, amount_due: 500 })?.amount, 500);
  assert.equal(billingCharge({ ...paid, id: "ch_123" }), undefined);
  assert.equal(billingCharge({ ...paid, hosted_invoice_url: "http://invoice.stripe.com/i/acct" })?.url, null);
  assert.equal(billingCharge({ ...paid, currency: "US" }), undefined);
  assert.equal(formatChargeAmount(1200, "usd"), "$12.00");
  assert.equal(formatChargeAmount(1200, "jpy"), "¥1,200");
});
