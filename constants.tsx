
import stallsSeed from './data/stalls.json';
import { Stall, Riad, SaharaTrek, CulturalEvent, FoodExperience } from './types';
import { HERO_PHOTOS, PHOTOS } from './data/photos';

export const HERO_IMAGES = [
  {
    url: HERO_PHOTOS.sahara,
    titleKey: 'hero.s1.title' as const,
    subtitleKey: 'hero.s1.sub' as const,
    title: "Sahara Gold",
    subtitle: "Endless dunes and starlit nights"
  },
  {
    url: HERO_PHOTOS.marrakech,
    titleKey: 'hero.s2.title' as const,
    subtitleKey: 'hero.s2.sub' as const,
    title: "Marrakech Red",
    subtitle: "The heart of Moroccan culture"
  },
  {
    url: HERO_PHOTOS.chefchaouen,
    titleKey: 'hero.s3.title' as const,
    subtitleKey: 'hero.s3.sub' as const,
    title: "The Blue Pearl",
    subtitle: "Chefchaouen's tranquil azure streets"
  },
  {
    url: HERO_PHOTOS.essaouira,
    titleKey: 'hero.s4.title' as const,
    subtitleKey: 'hero.s4.sub' as const,
    title: "Atlantic Breeze",
    subtitle: "Essaouira's historic coastal ramparts"
  }
];

export const STALLS = stallsSeed as Stall[];

export const CATEGORIES = [
  { name: 'Adventure', icon: '🏔️' },
  { name: 'Culture', icon: '🕌' },
  { name: 'Food', icon: '🥘' },
  { name: 'Relaxation', icon: '🌊' },
  { name: 'Photography', icon: '📸' }
];

export const RIADS: Riad[] = [
  {
    id: 'riad-01',
    name: 'Riad El Fenn',
    city: 'Marrakech',
    description: 'A vibrant boutique riad featuring contemporary art, colorful interiors, and a stunning rooftop terrace.',
    image: PHOTOS.riadMarrakech,
    price: 350,
    rating: 4.9,
    amenities: ['Pool', 'Spa', 'Rooftop Bar', 'Art Gallery'],
    availability: 'Available'
  },
  {
    id: 'riad-02',
    name: 'Riad Fes',
    city: 'Fès',
    description: 'A Relais & Châteaux property blending traditional Hispano-Moorish architecture with modern luxury.',
    image: PHOTOS.riadFes,
    price: 280,
    rating: 4.8,
    amenities: ['Pool', 'Gourmet Restaurant', 'Hammam', 'Library'],
    availability: 'Limited'
  },
  {
    id: 'riad-03',
    name: 'Riad Kniza',
    city: 'Marrakech',
    description: 'An 18th-century riad restored by a renowned antique dealer, offering an authentic and refined experience.',
    image: PHOTOS.riad,
    price: 220,
    rating: 4.7,
    amenities: ['Traditional Breakfast', 'Courtyard Garden', 'Fireplace'],
    availability: 'Booked'
  }
];

export const SAHARA_TREKS: SaharaTrek[] = [
  {
    id: 'trek-01',
    title: 'Erg Chebbi Camel Odyssey',
    duration: '3 Days / 2 Nights',
    difficulty: 'Moderate',
    price: 250,
    image: PHOTOS.sahara,
    description: 'Journey deep into the golden dunes of Merzouga on camelback, sleeping under the stars in a luxury Berber camp.',
    highlights: ['Sunset camel ride', 'Traditional Gnaoua music', 'Stargazing in the Sahara'],
    itinerary: [
      { day: 1, title: 'Arrival in Merzouga', description: 'Meet your guide and begin the camel trek into the dunes.' },
      { day: 2, title: 'Dune Exploration', description: 'Visit a nomadic family and learn about their way of life.' },
      { day: 3, title: 'Sunrise & Return', description: 'Watch the sunrise from the highest dune before trekking back.' }
    ]
  },
  {
    id: 'trek-02',
    title: 'Zagora Desert Express',
    duration: '2 Days / 1 Night',
    difficulty: 'Easy',
    price: 120,
    image: PHOTOS.zagora,
    description: 'A perfect short getaway to the rocky desert of Zagora, ideal for those with limited time.',
    highlights: ['Draa Valley views', 'Overnight in a desert camp', 'Kasbah visits'],
    itinerary: [
      { day: 1, title: 'Marrakech to Zagora', description: 'Drive through the High Atlas Mountains and Draa Valley.' },
      { day: 2, title: 'Return to Marrakech', description: 'Explore the historic Kasbah of Ait Ben Haddou on the way back.' }
    ]
  }
];

export const CULTURAL_EVENTS: CulturalEvent[] = [
  {
    id: 'event-01',
    name: 'Gnaoua World Music Festival',
    city: 'Essaouira',
    date: 'June 2024',
    description: 'A celebration of Gnaoua music and world rhythms in the breezy coastal city of Essaouira.',
    image: PHOTOS.gnaoua,
    category: 'Music'
  },
  {
    id: 'event-02',
    name: 'Marrakech International Film Festival',
    city: 'Marrakech',
    date: 'November 2024',
    description: 'One of the most prestigious film festivals in Africa and the Middle East.',
    image: PHOTOS.jemaaNight,
    category: 'Art'
  },
  {
    id: 'event-03',
    name: 'Fes Festival of World Sacred Music',
    city: 'Fès',
    date: 'May 2024',
    description: 'A spiritual and musical journey featuring artists from around the globe in the historic city of Fès.',
    image: PHOTOS.fesGate,
    category: 'Music'
  }
];

export const FOOD_EXPERIENCES: FoodExperience[] = [
  {
    id: 'food-01',
    title: 'Marrakech Street Food Tour',
    city: 'Marrakech',
    description: 'Taste your way through the vibrant Jemaa el-Fnaa and the hidden alleys of the medina.',
    image: PHOTOS.spices,
    price: 45,
    duration: '3 Hours',
    menuHighlights: ['Tanjia', 'Harira Soup', 'Moroccan Pastries'],
    type: 'Tour'
  },
  {
    id: 'food-02',
    title: 'Traditional Cooking Class',
    city: 'Fès',
    description: 'Learn the secrets of Moroccan spices and cook a full meal with a local family.',
    image: PHOTOS.tagine,
    price: 60,
    duration: '4 Hours',
    menuHighlights: ['Couscous', 'Chicken Tagine with Olives', 'Mint Tea'],
    type: 'Class'
  },
  {
    id: 'food-03',
    title: 'Rooftop Dining Experience',
    city: 'Marrakech',
    description: 'Enjoy a gourmet Moroccan dinner with panoramic views of the Atlas Mountains.',
    image: PHOTOS.tea,
    price: 75,
    duration: '2 Hours',
    menuHighlights: ['Lamb Tagine with Prunes', 'Zaalouk', 'Pastilla'],
    type: 'Dining'
  }
];

export const ANALYTICS_DATA = [
  { name: 'Jan', revenue: 4000, bookings: 240 },
  { name: 'Feb', revenue: 3000, bookings: 198 },
  { name: 'Mar', revenue: 2000, bookings: 980 },
  { name: 'Apr', revenue: 2780, bookings: 390 },
  { name: 'May', revenue: 1890, bookings: 480 },
  { name: 'Jun', revenue: 2390, bookings: 380 },
];
