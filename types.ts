
export interface ClimateData {
  high: number;
  low: number;
  rain_days: number;
}

export interface Climate {
  spring: ClimateData;
  summer: ClimateData;
  autumn: ClimateData;
  winter: ClimateData;
}

export interface Place {
  id: string;
  name: string;
  description: string;
  /** Only set when the photo shows this place (MSJ-277); venue cards without one show an icon. */
  image?: string;
  price: number;
  category: 'Activity' | 'Hotel' | 'Camp' | 'Restaurant' | 'Landmark';
  coordinates?: { lat: number; lng: number };
}

export interface City {
  id: string;
  name: string;
  slug?: string; // URL part: /destinations/<slug>
  description?: string;
  image: string;
  highlights: string[];
  category?: string;
  region?: string;
  coordinates?: { lat: number; lng: number };
  budget?: string;
  unesco?: boolean;
  tags?: string[];
  climate?: Climate;
  places?: Place[];
  /** MSJ-378: riads, treks, events and food on this city (bundled only; read them through data/morocco.ts). */
  experiences?: CityExperience[];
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
  /** MSJ-515: city of the stall (stalls.city_id, migration 20261206000051), when known. */
  cityId?: string;
}

export interface Booking {
  id: string;
  userId?: string; // Link to user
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
  commuteTime?: string;
  commuteFees?: string;
  coordinates?: { lat: number; lng: number };
  hotel?: { name: string; description: string; price: string };
  bar?: { name: string; description: string };
  monument?: { name: string; description: string };
  event?: { name: string; description: string; time: string };
}

export interface ItineraryResponse {
  title: string;
  summary: string;
  itinerary: ItineraryItem[];
  culturalAdvice: string[];
}

export interface SavedItinerary extends ItineraryResponse {
  id: string;
  userId: string;
  createdAt: string;
  style: 'adventure' | 'relaxation' | 'culture' | 'business' | 'history' | 'art' | 'coastal' | 'culinary';
  isBusinessTrip?: boolean;
  businessHours?: number;
}

export interface AuditLog {
  id: string;
  action: string;
  details: string;
  userId: string;
  status: 'success' | 'failure';
  timestamp: string;
  companyId?: string;
}

export type UserRole = 'super_admin' | 'admin' | 'user' | 'artisan' | 'hotel_manager' | 'employee' | 'finance_manager' | 'travel_manager' | 'trip_planner' | 'agency_manager' | 'chauffeur' | 'editor' | 'viewer';

/** Roles an admin can assign or view as. 'super_admin' is held only by the platform owner(s). */
export const USER_ROLES: UserRole[] = [
  'admin', 'user', 'artisan', 'hotel_manager', 'employee', 'finance_manager', 
  'travel_manager', 'trip_planner', 'agency_manager', 'chauffeur', 'editor', 'viewer'
];

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  roles?: UserRole[]; // every role the account holds (role = highest)
  /** IAM permission keys from the database (public.my_permissions()); empty when signed out. */
  permissions?: string[];
  isSuperAdmin?: boolean; // may grant or remove admin (enforced in the database)
  /** MSJ-332: active support assignment (support_agents, migration 033); not an app role. */
  supportTeam?: 'commercial' | 'guide';
  avatar?: string;
  favorites?: string[]; // Array of product/stall/city IDs
  companyId?: string;
  profile?: TravellerProfile;
}

/** Who travels: the trip planner's choice, also kept on the profile (profiles.travel_party, MSJ-488). */
export const TRAVEL_PARTIES = ['solo', 'couple', 'family', 'friends'] as const;
export type TravelParty = (typeof TRAVEL_PARTIES)[number];
/** Why they travel: holiday, visiting family (Moroccans living abroad) or a spiritual trip (profiles.trip_reason, MSJ-488). */
export const TRIP_REASONS = ['holiday', 'family_visit', 'spiritual'] as const;
export type TripReason = (typeof TRIP_REASONS)[number];

/** What a traveller tells us about themselves (profiles table, editable by the owner). */
export interface TravellerProfile {
  homeCountry?: string;
  bio?: string;
  travelStyle?: 'culture' | 'adventure' | 'relaxation' | 'history' | 'art' | 'coastal' | 'culinary' | 'business';
  interests: string[];
  preferredLanguage: 'en' | 'fr' | 'ar';
  budgetLevel?: 'backpacker' | 'moderate' | 'luxury';
  /** Prefills the planner's "Who's travelling" (MSJ-488). */
  travelParty?: TravelParty;
  /** Prefills the planner's "Reason for the trip" (MSJ-488). */
  tripReason?: TripReason;
  memberSince?: string;
}

export interface TravelPolicy {
  id: string;
  companyId: string;
  maxHotelPricePerNight: number;
  maxFlightPrice: number;
  allowedCategories: string[];
}

export interface Expense {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  category: string;
  date: string;
  merchant: string;
  status: 'pending' | 'approved' | 'rejected';
  isCompliant: boolean;
  receiptUrl?: string;
  taxAmount: number;
  /** MSJ-34: supplier ICE (15 digits) from the invoice; needed to deduct the VAT. */
  supplierIce?: string | null;
  /** MSJ-218: which approvers the claim needs, and the stage it waits at (set by the database). */
  approvalPath?: 'manager' | 'finance' | 'manager_finance';
  approvalStep?: 'manager' | 'finance' | null;
  approverId?: string | null;
  /** MSJ-222: cost centre or project (ERP code) the claim is charged to. */
  costCentreId?: string | null;
  costCentreCode?: string | null;
  /** MSJ-221: per diem and mileage claims are computed by the database. */
  kind?: 'standard' | 'per_diem' | 'mileage';
}

export interface VirtualCard {
  id: string;
  userId: string;
  lastFour: string;
  expiry: string;
  limit: number;
  spent: number;
  status: 'active' | 'frozen';
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
}

export interface ReservationItem {
  id: string;
  cityId: string;
  placeId: string;
  name: string;
  price: number;
  category: string;
  date: string;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
}

export interface Riad {
  id: string;
  name: string;
  city: string;
  description: string;
  image: string;
  price: number;
  rating: number;
  amenities: string[];
  availability: 'Available' | 'Limited' | 'Booked';
}

export interface SaharaTrek {
  id: string;
  title: string;
  duration: string;
  difficulty: 'Easy' | 'Moderate' | 'Challenging';
  price: number;
  image: string;
  description: string;
  highlights: string[];
  itinerary: { day: number; title: string; description: string }[];
}

export interface CulturalEvent {
  id: string;
  name: string;
  city: string;
  date: string;
  description: string;
  image: string;
  category: 'Festival' | 'Music' | 'Art' | 'Religious';
}

export interface FoodExperience {
  id: string;
  title: string;
  city: string;
  description: string;
  image: string;
  price: number;
  duration: string;
  menuHighlights: string[];
  type: 'Tour' | 'Class' | 'Dining';
}

/** MSJ-378: how data/morocco.json stores the four lists on a city; the city comes from the parent. */
export type CityExperience =
  | ({ kind: 'riad' } & Omit<Riad, 'city'>)
  | ({ kind: 'trek' } & SaharaTrek)
  | ({ kind: 'event' } & Omit<CulturalEvent, 'city'>)
  | ({ kind: 'food' } & Omit<FoodExperience, 'city'>);
