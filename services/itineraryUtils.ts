
import { ItineraryItem, ItineraryResponse } from '../types';

export const filterItinerary = (itinerary: ItineraryItem[], query: string): ItineraryItem[] => {
  if (!query.trim()) return itinerary;
  
  const lowerQuery = query.toLowerCase();
  return itinerary.filter(item => 
    item.location.toLowerCase().includes(lowerQuery) ||
    item.activities.some(act => act.toLowerCase().includes(lowerQuery)) ||
    (item.hotel?.name.toLowerCase().includes(lowerQuery)) ||
    (item.monument?.name.toLowerCase().includes(lowerQuery)) ||
    (item.bar?.name.toLowerCase().includes(lowerQuery)) ||
    (item.event?.name.toLowerCase().includes(lowerQuery))
  );
};

/** Plain-text version for sharing by clipboard or email. */
export const itineraryToText = (it: ItineraryResponse): string =>
  [
    it.title,
    it.summary,
    '',
    ...it.itinerary.map((d) => `Day ${d.day} – ${d.location}: ${d.activities.join('; ')}`),
    '',
    ...(it.culturalAdvice.length ? ['Tips:', ...it.culturalAdvice.map((a) => `• ${a}`)] : []),
    '',
    `Planned with Morocco AI Tour – ${typeof window !== 'undefined' ? window.location.origin : ''}`,
  ].join('\n');
