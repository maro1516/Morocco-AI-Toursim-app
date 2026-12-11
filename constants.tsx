
import stallsSeed from './data/stalls.json';
import { Stall } from './types';
import { HERO_PHOTOS } from './data/photos';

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

// MSJ-378: riads, treks, events and food live on their city in data/morocco.json
// (read them with riads(), treks(), events(), foodExperiences() from data/morocco.ts).

export const ANALYTICS_DATA = [
  { name: 'Jan', revenue: 4000, bookings: 240 },
  { name: 'Feb', revenue: 3000, bookings: 198 },
  { name: 'Mar', revenue: 2000, bookings: 980 },
  { name: 'Apr', revenue: 2780, bookings: 390 },
  { name: 'May', revenue: 1890, bookings: 480 },
  { name: 'Jun', revenue: 2390, bookings: 380 },
];
