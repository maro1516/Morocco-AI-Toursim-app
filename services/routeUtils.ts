
import { City, ItineraryItem } from '../types';

export interface RouteInsights {
  totalDistance: number; // in km
  estimatedTravelTime: number; // in hours
  efficiencyScore: number; // 0-100
}

export const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return d;
};

const deg2rad = (deg: number): number => {
  return deg * (Math.PI / 180);
};

export const calculateRouteInsights = (itinerary: ItineraryItem[]): RouteInsights => {
  let totalDistance = 0;
  const points = itinerary.filter(item => item.coordinates);

  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i].coordinates!;
    const p2 = points[i + 1].coordinates!;
    totalDistance += getDistance(p1.lat, p1.lng, p2.lat, p2.lng);
  }

  // Average speed in Morocco (mix of highways and local roads)
  const averageSpeed = 80; // km/h
  const estimatedTravelTime = totalDistance / averageSpeed;

  // Efficiency score: higher is better (less backtracking)
  // We'll compare total distance to the direct distance from start to end
  let efficiencyScore = 100;
  if (points.length > 2) {
    const start = points[0].coordinates!;
    const end = points[points.length - 1].coordinates!;
    const directDistance = getDistance(start.lat, start.lng, end.lat, end.lng);
    
    // If total distance is much larger than direct distance, score is lower
    // This is a simple heuristic
    const ratio = totalDistance / directDistance;
    efficiencyScore = Math.max(0, Math.min(100, Math.round(100 / (ratio * 0.5 + 0.5))));
  }

  return {
    totalDistance: Math.round(totalDistance),
    estimatedTravelTime: Math.round(estimatedTravelTime * 10) / 10,
    efficiencyScore,
  };
};

type LatLng = { lat: number; lng: number };
const dist = (a: LatLng, b: LatLng) => getDistance(a.lat, a.lng, b.lat, b.lng);
const pathLength = (pts: LatLng[]) => pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0);

/**
 * Shortest visiting order for a tour (open path, fixed start): nearest
 * neighbour, then 2-opt improvement. Exact enough for the handful of cities a
 * traveller picks, deterministic, and free (no AI call). Cities without
 * coordinates keep their position at the end. With `fixedStart: false` every
 * city is tried as the start and the shortest result wins.
 */
export function optimizeRoute(cities: City[], { fixedStart = true } = {}): City[] {
  const located = cities.filter((c) => c.coordinates);
  const rest = cities.filter((c) => !c.coordinates);
  if (located.length < 3) return [...located, ...rest];
  if (!fixedStart) {
    const best = located
      .map((start) => optimizeRoute([start, ...located.filter((c) => c !== start)]))
      .reduce((a, b) => (pathLength(b.map((c) => c.coordinates!)) < pathLength(a.map((c) => c.coordinates!)) ? b : a));
    return [...best, ...rest];
  }

  const order = [located[0]];
  const left = located.slice(1);
  while (left.length) {
    const last = order[order.length - 1].coordinates!;
    let best = 0;
    left.forEach((c, i) => {
      if (dist(last, c.coordinates!) < dist(last, left[best].coordinates!)) best = i;
    });
    order.push(left.splice(best, 1)[0]);
  }

  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < order.length - 1; i++) {
      for (let j = i + 1; j < order.length; j++) {
        const candidate = [...order.slice(0, i), ...order.slice(i, j + 1).reverse(), ...order.slice(j + 1)];
        if (pathLength(candidate.map((c) => c.coordinates!)) + 1e-9 < pathLength(order.map((c) => c.coordinates!))) {
          order.splice(0, order.length, ...candidate);
          improved = true;
        }
      }
    }
  }
  return [...order, ...rest];
}
