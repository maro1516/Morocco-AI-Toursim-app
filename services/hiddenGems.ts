// MSJ-248: hidden gem of the week (table public.hidden_gems, migration 025). Read: the current
// published gem; write: admins only (RLS). Before migration 025 is applied, reads return null.
import { supabase } from './supabaseClient';

export interface HiddenGem {
  id: string; weekStart: string; place: string; cityName: string | null;
  title: Record<'en' | 'fr' | 'ar', string | null>; body: Record<'en' | 'fr' | 'ar', string | null>;
  imageUrl: string | null; suggestedBy: string | null; sponsored: boolean; published: boolean;
}
type Row = Record<string, unknown>;
const toGem = (r: Row): HiddenGem => ({
  id: String(r.id), weekStart: String(r.week_start), place: String(r.place), cityName: (r.city_name as string) ?? null,
  title: { en: r.title_en as string, fr: (r.title_fr as string) ?? null, ar: (r.title_ar as string) ?? null },
  body: { en: r.body_en as string, fr: (r.body_fr as string) ?? null, ar: (r.body_ar as string) ?? null },
  imageUrl: (r.image_url as string) ?? null, suggestedBy: (r.suggested_by as string) ?? null,
  sponsored: Boolean(r.sponsored), published: Boolean(r.published),
});

/** The gem for this week (latest published one whose week has started), or null. Never throws. */
export async function currentGem(): Promise<HiddenGem | null> {
  try {
    const { data, error } = await supabase.from('hidden_gems').select('*').order('week_start', { ascending: false }).limit(1);
    if (error || !data?.length) return null;
    return toGem(data[0] as Row);
  } catch {
    return null;
  }
}

export interface NewGem {
  weekStart: string; place: string; cityName?: string; titleEn: string; bodyEn: string;
  titleFr?: string; bodyFr?: string; titleAr?: string; bodyAr?: string;
  imageUrl?: string; suggestedBy?: string; sponsored: boolean; published: boolean;
}
/** Admin: schedule a gem for a week (RLS refuses everyone else). */
export async function scheduleGem(g: NewGem): Promise<void> {
  const empty = (v?: string) => (v && v.trim() ? v.trim() : null);
  const { error } = await supabase.from('hidden_gems').insert({
    week_start: g.weekStart, place: g.place.trim(), city_name: empty(g.cityName),
    title_en: g.titleEn.trim(), body_en: g.bodyEn.trim(),
    title_fr: empty(g.titleFr), body_fr: empty(g.bodyFr), title_ar: empty(g.titleAr), body_ar: empty(g.bodyAr),
    image_url: empty(g.imageUrl), suggested_by: empty(g.suggestedBy), sponsored: g.sponsored, published: g.published,
  });
  if (error) throw new Error(error.message);
}
