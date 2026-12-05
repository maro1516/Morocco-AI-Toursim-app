// MSJ-223: duplicate detection for supplier invoices (and claims). Same rule as public.find_duplicate_invoices:
// same file, or same invoice number from a similar supplier, or same supplier + amount + date. A warning, never a block.
import { merchantSimilar } from './cardMatching';

export interface InvoiceLike { id: string; supplier: string; amount: number; invoiceDate: string; invoiceNumber?: string | null; fileHash?: string | null }
export type DuplicateReason = 'same_file' | 'same_number' | 'same_amount_date';

const num = (s?: string | null) => (s ?? '').trim().toLowerCase();

export function duplicateReason(a: Omit<InvoiceLike, 'id'>, b: Omit<InvoiceLike, 'id'>): DuplicateReason | null {
  if (a.fileHash && a.fileHash === b.fileHash) return 'same_file';
  if (num(a.invoiceNumber) && num(a.invoiceNumber) === num(b.invoiceNumber) && merchantSimilar(a.supplier, b.supplier)) return 'same_number';
  if (a.amount === b.amount && a.invoiceDate === b.invoiceDate && merchantSimilar(a.supplier, b.supplier)) return 'same_amount_date';
  return null;
}

/** For each invoice, the earlier one it looks like (to flag possible duplicates in a list). */
export function flagDuplicates<T extends InvoiceLike & { createdAt: string }>(rows: T[]): Map<string, { of: string; reason: DuplicateReason }> {
  const sorted = [...rows].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
  const out = new Map<string, { of: string; reason: DuplicateReason }>();
  sorted.forEach((r, i) => {
    for (let j = 0; j < i; j++) {
      const reason = duplicateReason(r, sorted[j]);
      if (reason) { out.set(r.id, { of: sorted[j].id, reason }); break; }
    }
  });
  return out;
}

/** SHA-256 of a file, hex. Same file uploaded twice → same hash. */
export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
