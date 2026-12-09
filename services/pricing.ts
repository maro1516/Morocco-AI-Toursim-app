// MSJ-297: one place decides whether a price may be shown.
// Every price in the bundled data (data/morocco.json, constants.tsx, data/stalls.json) is seed
// data that no partner confirmed. Project rule: never show invented prices. Until partner
// listings carry a confirmed price (MSJ-259 listings), the UI shows "Price on request".

/** A price a partner confirmed. Seed numbers are never marked verified. */
export interface PriceSource {
  price?: number | null;
  priceVerified?: boolean;
}

/** True only for a positive price that a partner confirmed. */
export function canShowPrice(item: PriceSource | null | undefined): boolean {
  return !!item && item.priceVerified === true && typeof item.price === 'number' && item.price > 0;
}

/** Text for a price slot: the formatted amount when verified, otherwise the "on request" label. */
export function priceText(item: PriceSource | null | undefined, onRequest: string, currency = '$'): string {
  return canShowPrice(item) ? `${currency}${item!.price}` : onRequest;
}

/** The confirmed amount, or null when no partner confirmed it. Use it before any arithmetic
 *  (totals, estimates, policy checks) so an unverified number never reaches the screen. */
export function confirmedPrice(item: PriceSource | null | undefined): number | null {
  return canShowPrice(item) ? item!.price! : null;
}
