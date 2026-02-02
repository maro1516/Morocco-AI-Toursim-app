
import { City, Stall } from './types';

export const HERO_IMAGES = [
  {
    url: "https://images.unsplash.com/photo-1539020140153-e479b8c22e70?auto=format&fit=crop&q=80&w=2000",
    title: "Sahara Gold",
    subtitle: "Endless dunes and starlit nights"
  },
  {
    url: "https://images.unsplash.com/photo-1597212618440-806262de496b?auto=format&fit=crop&q=80&w=2000",
    title: "Marrakech Red",
    subtitle: "The heart of Moroccan culture"
  },
  {
    url: "https://images.unsplash.com/photo-1548013146-72479768bbaa?auto=format&fit=crop&q=80&w=2000",
    title: "The Blue Pearl",
    subtitle: "Chefchaouen's tranquil azure streets"
  },
  {
    url: "https://images.unsplash.com/photo-1627931326466-24e03f0b2405?auto=format&fit=crop&q=80&w=2000",
    title: "Atlantic Breeze",
    subtitle: "Essaouira's historic coastal ramparts"
  }
];

export const POPULAR_CITIES: City[] = [
  {
    id: 'marrakech',
    name: 'Marrakech',
    description: 'The Red City, famous for its vibrant souks, palaces, and the lively Jemaa el-Fnaa square.',
    image: 'https://images.unsplash.com/photo-1597212618440-806262de496b?auto=format&fit=crop&q=80&w=800',
    highlights: ['Majorelle Garden', 'Koutoubia Mosque', 'Bahia Palace']
  },
  {
    id: 'fez',
    name: 'Fez',
    description: 'The cultural capital, home to the world\'s oldest university and a labyrinthine medieval medina.',
    image: 'https://images.unsplash.com/photo-1549221193-4a6c8e963c0a?auto=format&fit=crop&q=80&w=800',
    highlights: ['Al Quaraouiyine University', 'Chouara Tannery', 'Bab Boujloud']
  },
  {
    id: 'chefchaouen',
    name: 'Chefchaouen',
    description: 'The Blue Pearl, nestled in the Rif Mountains, known for its stunning blue-washed buildings.',
    image: 'https://images.unsplash.com/photo-1548013146-72479768bbaa?auto=format&fit=crop&q=80&w=800',
    highlights: ['Ras El Ma', 'The Spanish Mosque', 'Plaza Uta el-Hammam']
  }
];

export const STALLS: Stall[] = [
  {
    id: '1',
    name: 'Atlas Ceramics',
    owner: 'Hassan Belkhayat',
    description: 'Hand-painted Zellige and traditional pottery from the Safi region.',
    image: 'https://images.unsplash.com/photo-1582298538104-fe2e74c27f59?auto=format&fit=crop&q=80&w=600',
    rating: 4.9,
    products: [
      { id: 'p1', name: 'Zellige Plate', price: 45, category: 'Pottery', image: 'https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&q=80&w=400' },
      { id: 'p2', name: 'Tajine Pot', price: 60, category: 'Cookware', image: 'https://images.unsplash.com/photo-1589113331629-fd690858e390?auto=format&fit=crop&q=80&w=400' }
    ]
  },
  {
    id: '2',
    name: 'Berber Weavers',
    owner: 'Fatima Zohra',
    description: 'Authentic Beni Ourain rugs and hand-woven textiles using natural dyes.',
    image: 'https://images.unsplash.com/photo-1611082216254-41126ca108f9?auto=format&fit=crop&q=80&w=600',
    rating: 4.8,
    products: [
      { id: 'p3', name: 'Beni Ourain Rug', price: 450, category: 'Home', image: 'https://images.unsplash.com/photo-1576016773942-3344d959bc91?auto=format&fit=crop&q=80&w=400' },
      { id: 'p4', name: 'Silk Cushion', price: 35, category: 'Decor', image: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&q=80&w=400' }
    ]
  }
];

export const CATEGORIES = [
  { name: 'Adventure', icon: '🏔️' },
  { name: 'Culture', icon: '🕌' },
  { name: 'Food', icon: '🥘' },
  { name: 'Relaxation', icon: '🌊' },
  { name: 'Photography', icon: '📸' }
];

export const ANALYTICS_DATA = [
  { name: 'Jan', revenue: 4000, bookings: 240 },
  { name: 'Feb', revenue: 3000, bookings: 198 },
  { name: 'Mar', revenue: 2000, bookings: 980 },
  { name: 'Apr', revenue: 2780, bookings: 390 },
  { name: 'May', revenue: 1890, bookings: 480 },
  { name: 'Jun', revenue: 2390, bookings: 380 },
];
