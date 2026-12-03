// Straight-line distances between places (no routing service, no cost).
type LatLng = { lat: number; lng: number };

/** Great-circle distance in km, rounded to the nearest km. */
export function km(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

/** The `n` places closest to `from` (itself and places without coordinates left out). */
export function nearestTo<T extends { id: string; coordinates?: LatLng }>(from: T, all: T[], n = 5): { place: T; km: number }[] {
  if (!from.coordinates) return [];
  const origin = from.coordinates;
  return all
    .filter((o) => o.id !== from.id && o.coordinates)
    .map((o) => ({ place: o, km: km(origin, o.coordinates!) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}
