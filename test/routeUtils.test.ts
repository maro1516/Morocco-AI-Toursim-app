
import { describe, it, expect } from 'vitest';
import { calculateRouteInsights } from '../services/routeUtils';
import { ItineraryItem } from '../types';

describe('calculateRouteInsights', () => {
  const mockItinerary: ItineraryItem[] = [
    {
      day: 1,
      location: 'Marrakech',
      activities: [],
      tips: '',
      coordinates: { lat: 31.6295, lng: -7.9811 }
    },
    {
      day: 2,
      location: 'Casablanca',
      activities: [],
      tips: '',
      coordinates: { lat: 33.5731, lng: -7.5898 }
    },
    {
      day: 3,
      location: 'Rabat',
      activities: [],
      tips: '',
      coordinates: { lat: 34.0209, lng: -6.8416 }
    }
  ];

  it('should calculate total distance correctly', () => {
    const insights = calculateRouteInsights(mockItinerary);
    // Marrakech to Casablanca is ~240km
    // Casablanca to Rabat is ~90km
    // Total ~330km
    expect(insights.totalDistance).toBeGreaterThan(300);
    expect(insights.totalDistance).toBeLessThan(400);
  });

  it('should calculate estimated travel time', () => {
    const insights = calculateRouteInsights(mockItinerary);
    // 330km at ~80km/h average = ~4.1 hours
    expect(insights.estimatedTravelTime).toBeGreaterThan(3);
    expect(insights.estimatedTravelTime).toBeLessThan(6);
  });

  it('should provide an efficiency score', () => {
    const insights = calculateRouteInsights(mockItinerary);
    expect(insights.efficiencyScore).toBeGreaterThan(0);
    expect(insights.efficiencyScore).toBeLessThan(101);
  });
});
