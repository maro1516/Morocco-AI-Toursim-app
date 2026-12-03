import { Booking } from '../types';

/** Revenue (confirmed) and booking counts for the last `months` calendar months, oldest first. */
export function monthlySeries(bookings: Booking[], months = 7, now = new Date()) {
  const buckets = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, name: d.toLocaleString('en', { month: 'short' }), revenue: 0, bookings: 0 };
  });
  for (const b of bookings) {
    const d = new Date(b.date);
    const bucket = buckets.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (!bucket) continue;
    bucket.bookings += 1;
    if (b.status === 'confirmed') bucket.revenue += b.amount;
  }
  return buckets.map(({ key: _key, ...rest }) => rest);
}

/** Share of bookings per type, for the mix chart. */
export function bookingMix(bookings: Booking[]) {
  const label = { hotel: 'Hotels', activity: 'Activities', bazaar: 'Bazaar' } as const;
  return (Object.keys(label) as (keyof typeof label)[]).map((type) => ({
    name: label[type],
    value: bookings.filter((b) => b.type === type).length,
  }));
}

export const confirmedRevenue = (bookings: Booking[]) =>
  bookings.filter((b) => b.status === 'confirmed').reduce((s, b) => s + b.amount, 0);

/** CSV (RFC 4180 quoting) for spreadsheet export. */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.map(cell).join(','), ...rows.map((r) => headers.map((h) => cell(r[h])).join(','))].join('\r\n');
}
