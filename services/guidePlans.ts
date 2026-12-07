// MSJ-415: the itinerary behind each travel guide, so "Load This Itinerary Into Trip Planner" fills the planner
// with the guide's own cities and length. City slugs match data/morocco.json; slugs match data/guides.json.
export interface GuidePlan { guide: string; cities: string[]; days: number }

export const GUIDE_PLANS: GuidePlan[] = [
  { guide: 'marrakech-in-3-days', cities: ['marrakech'], days: 3 },
  { guide: 'sahara-desert-trip', cities: ['marrakech', 'ouarzazate', 'merzouga'], days: 4 },
  { guide: 'best-time-to-visit-morocco', cities: ['fes', 'chefchaouen', 'marrakech'], days: 7 },
  // The classic loop the "How Morocco AI tours work" guide walks through: Marrakech, the Dadès, the dunes, Fès.
  { guide: 'how-morocco-ai-tours-work', cities: ['marrakech', 'dades-valley', 'merzouga', 'fes'], days: 7 },
];

export const guidePlan = (slug: string | null | undefined) => GUIDE_PLANS.find((p) => p.guide === slug);
