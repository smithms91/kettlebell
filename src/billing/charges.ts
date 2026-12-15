export const billingChargeStatuses = ["paid", "open", "void", "uncollectible"] as const;

export type BillingChargeStatus = (typeof billingChargeStatuses)[number];

export type BillingCharge = {
  id: string;
  created: string;
  /** Stripe minor units, such as cents. */
  amount: number;
  currency: string;
  status: BillingChargeStatus;
  number: string | null;
  url: string | null;
};

const zeroDecimal = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"]);

function httpsUrl(value: unknown) {
  if (typeof value !== "string") return null;
  const url = URL.parse(value);
  return url?.protocol === "https:" && !url.username && !url.password ? url.href : null;
}

/** Keep only fields the signed-in owner should see for one of their own invoices. */
export function billingCharge(value: unknown): BillingCharge | undefined {
  if (!value || typeof value !== "object") return;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !/^in_[A-Za-z0-9]+$/.test(row.id)) return;
  if (typeof row.created !== "number" || !Number.isInteger(row.created) || row.created < 0) return;
  if (typeof row.currency !== "string" || !/^[a-z]{3}$/.test(row.currency)) return;
  if (typeof row.status !== "string" || !(billingChargeStatuses as readonly string[]).includes(row.status)) return;
  const rawAmount = row.status === "open" || row.status === "uncollectible" ? row.amount_due : row.amount_paid;
  if (typeof rawAmount !== "number" || !Number.isInteger(rawAmount) || rawAmount < 0) return;
  const created = new Date(row.created * 1000);
  if (Number.isNaN(created.getTime())) return;
  const number = typeof row.number === "string" && row.number.trim() ? row.number.trim().slice(0, 40) : null;
  return {
    id: row.id,
    created: created.toISOString(),
    amount: rawAmount,
    currency: row.currency,
    status: row.status as BillingChargeStatus,
    number,
    url: httpsUrl(row.hosted_invoice_url),
  };
}

export function formatChargeAmount(amount: number, currency: string) {
  const major = zeroDecimal.has(currency) ? amount : amount / 100;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(major);
}
