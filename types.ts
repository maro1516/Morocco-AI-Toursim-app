
export interface City {
  id: string;
  name: string;
  description: string;
  image: string;
  highlights: string[];
}

export interface Product {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
}

export interface Stall {
  id: string;
  name: string;
  owner: string;
  description: string;
  image: string;
  products: Product[];
  rating: number;
}

export interface Booking {
  id: string;
  type: 'hotel' | 'activity' | 'bazaar';
  itemName: string;
  date: string;
  amount: number;
  status: 'confirmed' | 'pending' | 'cancelled';
  customerName: string;
}

export interface ItineraryItem {
  day: number;
  location: string;
  activities: string[];
  tips: string;
}

export interface ItineraryResponse {
  title: string;
  summary: string;
  itinerary: ItineraryItem[];
  culturalAdvice: string[];
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
}
