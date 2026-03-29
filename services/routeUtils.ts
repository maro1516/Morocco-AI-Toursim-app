
import { ItineraryItem } from '../types';

export interface RouteInsights {
  totalDistance: number; // in km
  estimatedTravelTime: number; // in hours
  efficiencyScore: number; // 0-100
}

const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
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
