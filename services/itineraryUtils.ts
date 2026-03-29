
import { ItineraryItem } from '../types';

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
