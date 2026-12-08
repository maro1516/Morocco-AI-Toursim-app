// MSJ-415: the itinerary behind each travel guide, so "Load This Itinerary Into Trip Planner" fills the planner
// with the guide's own cities and length. MSJ-442: the plan lives in data/guides.json ("plan"), so the pre-rendered
// TouristTrip markup and the planner read the same cities. City slugs match data/morocco.json.
import guides from '../data/guides.json';

export interface GuidePlan { guide: string; cities: string[]; days: number }

export const GUIDE_PLANS: GuidePlan[] = (guides as { slug: string; plan?: { cities: string[]; days: number } }[])
  .filter((g) => g.plan)
  .map((g) => ({ guide: g.slug, cities: g.plan!.cities, days: g.plan!.days }));

export const guidePlan = (slug: string | null | undefined) => GUIDE_PLANS.find((p) => p.guide === slug);
