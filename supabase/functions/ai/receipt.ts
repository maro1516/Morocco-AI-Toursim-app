// MSJ-224: reading receipts and supplier invoices. Pure module (no Deno APIs) so Vitest covers it.
// The model's answer is never trusted as is: every field is checked and anything doubtful is returned empty,
// so the person fills it in. The form is pre-filled for the person to confirm; nothing is saved automatically.

export const RECEIPT_CATEGORIES = ['Hotel', 'Meal', 'Transport', 'Flight', 'Activity', 'Other'] as const;
export type ReceiptCategory = (typeof RECEIPT_CATEGORIES)[number];

export interface ReceiptReading {
  merchant: string | null; date: string | null; total: number | null; currency: string | null;
  tax: number | null; category: ReceiptCategory; invoiceNumber: string | null; supplierIce: string | null;
}

export const RECEIPT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'application/pdf'];

export const RECEIPT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    merchant: { type: 'STRING', nullable: true },
    date: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD' },
    total: { type: 'NUMBER', nullable: true },
    currency: { type: 'STRING', nullable: true, description: 'ISO 4217 code, e.g. MAD' },
    tax: { type: 'NUMBER', nullable: true },
    category: { type: 'STRING', enum: [...RECEIPT_CATEGORIES] },
    invoiceNumber: { type: 'STRING', nullable: true },
    supplierIce: { type: 'STRING', nullable: true, description: 'Moroccan ICE, 15 digits' },
  },
  required: ['category'],
};

export const RECEIPT_PROMPT = `Read this receipt or supplier invoice. Return only what is printed on it.
If a field is not clearly printed, return null for it: never guess. "total" is the amount paid including tax.
"tax" is the VAT (TVA) amount, not the rate. Dates as YYYY-MM-DD. Currency as an ISO code (DH or Dhs means MAD).
"supplierIce" is the 15-digit ICE number of a Moroccan supplier if printed.`;

const money = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(/\s/g, '').replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n > 0 && n < 10_000_000 ? Math.round(n * 100) / 100 : null;
};

/** Checks and cleans what the model returned. `today` (YYYY-MM-DD) rejects dates in the future. */
export function normalizeReceipt(raw: unknown, today: string): ReceiptReading {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : null);

  const total = money(r.total);
  let tax = money(r.tax);
  if (tax != null && (total == null || tax >= total)) tax = null;

  const d = typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !Number.isNaN(Date.parse(r.date)) ? r.date : null;
  const date = d && d <= today && d >= '2000-01-01' ? d : null;

  let currency = typeof r.currency === 'string' ? r.currency.trim().toUpperCase() : '';
  if (/^(DH|DHS|MAD|DIRHAMS?)$/.test(currency)) currency = 'MAD';
  if (currency === '€') currency = 'EUR';

  const ice = typeof r.supplierIce === 'string' ? r.supplierIce.replace(/\D/g, '') : '';
  const category = RECEIPT_CATEGORIES.includes(r.category as ReceiptCategory) ? (r.category as ReceiptCategory) : 'Other';

  return {
    merchant: text(r.merchant, 200), date, total, currency: /^[A-Z]{3}$/.test(currency) ? currency : null,
    tax, category, invoiceNumber: text(r.invoiceNumber, 60), supplierIce: ice.length === 15 ? ice : null,
  };
}

/**
 * Receipts are personal data. Google's unpaid Gemini tier may use inputs to improve its products and asks
 * not to send personal information, so receipt reading runs only when the paid tier is declared.
 */
export const receiptReadingAllowed = (env: (k: string) => string | undefined) => env('GEMINI_PAID_TIER') === 'true';
