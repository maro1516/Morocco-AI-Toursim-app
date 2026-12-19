// Car rental with a chauffeur (migration 20261211230001): catalogue cards, the chauffeur console and the admin tab.
// Reads go through RLS (visitors see published chauffeurs only); writes are checked again in the database.
// Never shows a number nobody entered: the price is the driver's own, reviews are verified bookings published
// by an admin, and an external rating is shown only with its platform, its public link and the date it was copied.
import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { slugify } from './slug';
import type { CatalogItem } from './catalog';
import { PHOTOS } from '../data/photos';
import { NO_FACTS, offerFactsColumns, toOfferFacts, type OfferFacts } from './offerTerms';

export const EXTERNAL_PLATFORMS = ['trustpilot', 'google', 'tripadvisor', 'getyourguide', 'viator', 'other'] as const;
export type ExternalPlatform = (typeof EXTERNAL_PLATFORMS)[number];
const PLATFORM_NAME: Record<Exclude<ExternalPlatform, 'other'>, string> = {
  trustpilot: 'Trustpilot', google: 'Google', tripadvisor: 'Tripadvisor', getyourguide: 'GetYourGuide', viator: 'Viator',
};

export interface ExternalRating {
  id?: string;
  partnerId: string;
  platform: ExternalPlatform;
  platformName: string | null;
  score: number;
  scale: 5 | 10;
  reviewCount: number | null;
  sourceUrl: string;
  checkedOn: string;
}

export interface ChauffeurProfile {
  partnerId: string;
  bio: string | null;
  languages: string[];
  serviceCityIds: string[];
  yearsDriving: number | null;
  vehicleMake: string | null;
  vehicleModel: string | null;
  vehicleYear: number | null;
  vehicleSeats: number | null;
  airConditioning: boolean;
  photoUrl: string | null;
  licenceCheckedAt: string | null;
  insuranceCheckedAt: string | null;
}

export interface ChauffeurOffer {
  id: string;
  partnerId: string;
  name: string;
  capacity: number;
  priceMad: number | null;
  published: boolean;
  /** MSJ-511/512: cancellation terms and practical facts, as the driver entered them. */
  facts: OfferFacts;
}

/** A published review as the card shows it (first name and trip month only, like the database keeps it). */
export interface CardReview { rating: number; comment: string | null; reviewerName: string; tripMonth: string }

/** What a catalogue card needs on top of the generic item. */
export interface ChauffeurCardInfo {
  partnerId: string;
  partnerName: string;
  listingId: string;
  seats: number;
  priceMad: number | null;
  languages: string[];
  vehicle: string | null;
  airConditioning: boolean;
  licenceChecked: boolean;
  insuranceChecked: boolean;
  reviews: { average: number; count: number } | null;
  /** MSJ-514: the latest published reviews, newest first (max 3). */
  latestReviews?: CardReview[];
  external: ExternalRating[];
  /** MSJ-511/512: the offer's cancellation terms and practical facts. */
  facts?: OfferFacts;
}

type Row = Record<string, unknown>;
const one = <T>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const num = (v: unknown): number | null => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** Platform name as shown: the brand for the known platforms, the admin's text for "other". */
export function platformLabel(r: Pick<ExternalRating, 'platform' | 'platformName'>, other = 'Other'): string {
  return r.platform === 'other' ? r.platformName?.trim() || other : PLATFORM_NAME[r.platform];
}

/** Average of published reviews, one decimal, or null when there is none (never a made-up default). */
export function reviewSummary(ratings: number[]): { average: number; count: number } | null {
  const valid = ratings.filter((r) => Number.isInteger(r) && r >= 1 && r <= 5);
  if (!valid.length) return null;
  return { average: Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10, count: valid.length };
}

/** MSJ-514: the newest published reviews with a comment or a rating, newest first, at most `max`. */
export function latestReviews(rows: Row[], max = 3): CardReview[] {
  return rows
    .map((x) => ({
      rating: Number(x.rating), comment: str(x.comment), reviewerName: str(x.reviewer_name) ?? '',
      tripMonth: str(x.trip_month) ?? '', publishedAt: str(x.published_at) ?? '',
    }))
    .filter((x) => Number.isInteger(x.rating) && x.rating >= 1 && x.rating <= 5 && x.reviewerName)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, max)
    .map(({ publishedAt: _p, ...r }) => r);
}

/** A rating is shown only when it is complete and its link is https (the database checks the same). */
// Platforms (Trustpilot's brand rules among them) treat an outdated score as misuse, so a copied score
// stops showing once its copy date is older than this; an admin re-checks it to bring it back.
export const EXTERNAL_RATING_MAX_AGE_DAYS = 90;

export function isShowableExternal(r: Partial<ExternalRating>, now: Date = new Date()): r is ExternalRating {
  if (!(typeof r.score === 'number' && (r.scale === 5 || r.scale === 10) && r.score >= 0 && r.score <= r.scale
    && typeof r.sourceUrl === 'string' && /^https:\/\//.test(r.sourceUrl) && typeof r.checkedOn === 'string' && !!r.checkedOn
    && (r.platform !== 'other' || !!r.platformName?.trim()))) return false;
  const checked = Date.parse(r.checkedOn);
  if (Number.isNaN(checked)) return false;
  const ageDays = (now.getTime() - checked) / 86_400_000;
  return ageDays <= EXTERNAL_RATING_MAX_AGE_DAYS;
}

export function toExternalRating(r: Row): ExternalRating {
  return {
    id: str(r.id) ?? undefined, partnerId: String(r.partner_id), platform: r.platform as ExternalPlatform,
    platformName: str(r.platform_name), score: Number(r.score), scale: Number(r.scale) === 10 ? 10 : 5,
    reviewCount: num(r.review_count), sourceUrl: String(r.source_url ?? ''), checkedOn: String(r.checked_on ?? ''),
  };
}

export function toProfile(r: Row): ChauffeurProfile {
  return {
    partnerId: String(r.partner_id), bio: str(r.bio), languages: (r.languages as string[]) ?? [],
    serviceCityIds: (r.service_city_ids as string[]) ?? [], yearsDriving: num(r.years_driving),
    vehicleMake: str(r.vehicle_make), vehicleModel: str(r.vehicle_model), vehicleYear: num(r.vehicle_year),
    vehicleSeats: num(r.vehicle_seats), airConditioning: r.air_conditioning !== false, photoUrl: str(r.photo_url),
    licenceCheckedAt: str(r.licence_checked_at), insuranceCheckedAt: str(r.insurance_checked_at),
  };
}

export function vehicleText(p: Pick<ChauffeurProfile, 'vehicleMake' | 'vehicleModel' | 'vehicleYear'>): string | null {
  const name = [p.vehicleMake, p.vehicleModel].filter(Boolean).join(' ');
  if (!name) return null;
  return p.vehicleYear ? `${name} (${p.vehicleYear})` : name;
}

/** Picture for a driver without a photo: a landscape already credited in data/photos.ts, never a person. */
export const CHAUFFEUR_FALLBACK_IMAGE = PHOTOS.atlas;

/**
 * One catalogue item per published car-with-driver offer. `cities` maps a city id to its display name.
 * The id is `chauffeur-<listing id>`: the request flow sends it and the database links the request to the driver.
 */
export function toChauffeurItems(rows: Row[], cities: { id: string; name: string }[], defaultDescription = ''): (CatalogItem & { chauffeur: ChauffeurCardInfo })[] {
  const cityName = new Map(cities.map((c) => [c.id, c.name]));
  const out: (CatalogItem & { chauffeur: ChauffeurCardInfo })[] = [];
  for (const r of rows) {
    const partner = one(r.partner as Row | Row[] | null);
    if (!partner || partner.kind !== 'chauffeur') continue;
    const profile = one(partner.chauffeur_profiles as Row | Row[] | null);
    const p = profile ? toProfile(profile) : null;
    const reviewRows = (partner.partner_reviews as Row[] | null) ?? [];
    const reviews = reviewRows.map((x) => Number(x.rating));
    const external = ((partner.external_ratings as Row[] | null) ?? []).map(toExternalRating).filter((r) => isShowableExternal(r));
    const city = cityName.get(String(partner.city_id ?? '')) ?? undefined;
    const priceMad = num(r.price_mad);
    const seats = Number(r.capacity);
    const vehicle = p ? vehicleText(p) : null;
    out.push({
      id: `chauffeur-${r.id}`,
      category: 'chauffeurs',
      title: String(r.name),
      ...(city ? { city, citySlug: slugify(city) } : {}),
      image: p?.photoUrl ?? CHAUFFEUR_FALLBACK_IMAGE,
      description: p?.bio ?? defaultDescription,
      tags: p?.languages ?? [],
      subtitle: String(partner.name),
      chauffeur: {
        partnerId: String(partner.id), partnerName: String(partner.name), listingId: String(r.id), seats, priceMad,
        languages: p?.languages ?? [], vehicle, airConditioning: p?.airConditioning ?? true,
        licenceChecked: !!p?.licenceCheckedAt, insuranceChecked: !!p?.insuranceCheckedAt,
        reviews: reviewSummary(reviews), latestReviews: latestReviews(reviewRows), external, facts: toOfferFacts(r),
      },
    });
  }
  return out;
}

// MSJ-511/512/514: the offer's terms and facts, and the review texts. Kept apart so the catalogue still loads (with the
// older columns) on a database where migration 20261219000100 is not applied yet.
const FACT_COLUMNS = 'cancellation_policy, duration_minutes, included, not_included, group_type, accessibility';
const CATALOG_SELECT =
  `id, name, capacity, price_mad, ${FACT_COLUMNS}, partner:partners!inner(id, name, kind, city_id, chauffeur_profiles(*), external_ratings(*), partner_reviews(rating, comment, reviewer_name, trip_month, published_at))`;
const CATALOG_SELECT_BASE =
  'id, name, capacity, price_mad, partner:partners!inner(id, name, kind, city_id, chauffeur_profiles(*), external_ratings(*), partner_reviews(rating))';

/** Published car-with-driver offers. Empty (never throws) when the migration is not live or nothing is published. */
export async function fetchChauffeurRows(): Promise<Row[]> {
  if (!isSupabaseConfigured) return [];
  const load = (select: string) => supabase.from('listings').select(select)
    .eq('kind', 'car_with_driver').eq('published', true).eq('partner.kind', 'chauffeur').limit(200);
  try {
    let { data, error } = await load(CATALOG_SELECT);
    if (error) ({ data, error } = await load(CATALOG_SELECT_BASE));
    if (error || !data) return [];
    return data as unknown as Row[];
  } catch {
    return [];
  }
}

/** Raw rows for the catalogue, loaded once per page view. */
export function useChauffeurRows(): Row[] {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    let live = true;
    fetchChauffeurRows().then((r) => { if (live) setRows(r); });
    return () => { live = false; };
  }, []);
  return rows;
}

// ---------- Chauffeur console ----------

export interface ConsolePartner { id: string; name: string; cityId: string | null; published: boolean }

export interface ChauffeurRequest {
  ref: string; status: string; partnerId: string; listingId: string | null; listingName: string | null;
  startDate: string; endDate: string | null; guests: number; notes: string | null; firstName: string;
  lang: string | null; hostNote: string | null; meetingPoint: string | null;
  proposedStart: string | null; proposedEnd: string | null; createdAt: string;
  rating: number | null; ratingComment: string | null;
}

const fail = (error: { message: string } | null) => { if (error) throw new Error(error.message); };

/** The chauffeur organisations the signed-in account belongs to (RLS: own memberships only). */
export async function myChauffeurPartners(userId: string): Promise<ConsolePartner[]> {
  const { data, error } = await supabase.from('partner_members')
    .select('partner:partners!inner(id, name, kind, city_id, published)').eq('user_id', userId).eq('partner.kind', 'chauffeur');
  fail(error);
  return ((data ?? []) as Row[]).map((r) => one(r.partner as Row | Row[]))
    .filter((p): p is Row => !!p)
    .map((p) => ({ id: String(p.id), name: String(p.name), cityId: str(p.city_id), published: !!p.published }));
}

export async function loadProfile(partnerId: string): Promise<ChauffeurProfile | null> {
  const { data, error } = await supabase.from('chauffeur_profiles').select('*').eq('partner_id', partnerId).maybeSingle();
  fail(error);
  return data ? toProfile(data as Row) : null;
}

export type ProfileInput = Omit<ChauffeurProfile, 'licenceCheckedAt' | 'insuranceCheckedAt'>;

/** Parses "Arabic, French , English" into a clean, de-duplicated list (max 10, the database limit). */
export function parseLanguages(text: string): string[] {
  const seen = new Set<string>();
  for (const part of text.split(',')) {
    const v = part.trim().slice(0, 40);
    if (v && ![...seen].some((s) => s.toLowerCase() === v.toLowerCase())) seen.add(v);
  }
  return [...seen].slice(0, 10);
}

export async function saveProfile(p: ProfileInput): Promise<void> {
  const { error } = await supabase.from('chauffeur_profiles').upsert({
    partner_id: p.partnerId, bio: p.bio?.trim() || null, languages: p.languages, service_city_ids: p.serviceCityIds,
    years_driving: p.yearsDriving, vehicle_make: p.vehicleMake?.trim() || null, vehicle_model: p.vehicleModel?.trim() || null,
    vehicle_year: p.vehicleYear, vehicle_seats: p.vehicleSeats, air_conditioning: p.airConditioning, photo_url: p.photoUrl?.trim() || null,
  });
  fail(error);
}

export async function listOffers(partnerId: string): Promise<ChauffeurOffer[]> {
  const load = (select: string) => supabase.from('listings').select(select)
    .eq('partner_id', partnerId).eq('kind', 'car_with_driver').order('created_at');
  let { data, error } = await load(`id, partner_id, name, capacity, price_mad, published, ${FACT_COLUMNS}`);
  if (error) ({ data, error } = await load('id, partner_id, name, capacity, price_mad, published'));
  fail(error);
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: String(r.id), partnerId: String(r.partner_id), name: String(r.name), capacity: Number(r.capacity),
    priceMad: num(r.price_mad), published: !!r.published, facts: toOfferFacts(r),
  }));
}

export async function saveOffer(o: Omit<ChauffeurOffer, 'id'> & { id?: string }): Promise<void> {
  const base = { name: o.name.trim(), capacity: o.capacity, price_mad: o.priceMad, published: o.published };
  const facts = offerFactsColumns(o.facts ?? NO_FACTS);
  const write = (fields: Record<string, unknown>) => (o.id
    ? supabase.from('listings').update(fields).eq('id', o.id)
    : supabase.from('listings').insert({ partner_id: o.partnerId, kind: 'car_with_driver', ...fields }));
  let { error } = await write({ ...base, ...facts });
  // Database without migration 20261219000100: an offer with no terms or facts still saves; one with them shows the error.
  if (error && Object.values(facts).every((v) => v === null)) ({ error } = await write(base));
  fail(error);
}

export async function deleteOffer(id: string): Promise<void> {
  const { error } = await supabase.from('listings').delete().eq('id', id);
  fail(error);
}

export async function chauffeurRequests(): Promise<ChauffeurRequest[]> {
  const { data, error } = await supabase.rpc('chauffeur_booking_requests');
  fail(error);
  return ((data ?? []) as Row[]).map((r) => ({
    ref: String(r.ref), status: String(r.status), partnerId: String(r.partner_id), listingId: str(r.listing_id),
    listingName: str(r.listing_name), startDate: String(r.start_date), endDate: str(r.end_date), guests: Number(r.guests),
    notes: str(r.notes), firstName: String(r.first_name ?? ''), lang: str(r.lang), hostNote: str(r.host_note),
    meetingPoint: str(r.meeting_point), proposedStart: str(r.proposed_start), proposedEnd: str(r.proposed_end),
    createdAt: String(r.created_at), rating: num(r.rating), ratingComment: str(r.rating_comment),
  }));
}

export type ChauffeurAction = 'approve' | 'propose' | 'decline';
export interface ChauffeurAnswer { note?: string; meetingPoint?: string; whatsapp?: string; proposedStart?: string; proposedEnd?: string }

/** Same rules as the database: decline and propose need a message, propose needs a start date. */
export function answerProblem(action: ChauffeurAction, a: ChauffeurAnswer): 'note' | 'date' | null {
  if ((action === 'decline' || action === 'propose') && !a.note?.trim()) return 'note';
  if (action === 'propose' && !a.proposedStart) return 'date';
  return null;
}

export async function respondToRequest(ref: string, action: ChauffeurAction, a: ChauffeurAnswer): Promise<string> {
  const { data, error } = await supabase.rpc('chauffeur_respond_booking', {
    _ref: ref, _action: action, _note: a.note?.trim() || null, _meeting_point: a.meetingPoint?.trim() || null,
    _whatsapp: a.whatsapp?.trim() || null, _proposed_start: a.proposedStart || null, _proposed_end: a.proposedEnd || null,
  });
  fail(error);
  return String(data);
}

export interface PublishedReview { id: string; rating: number; comment: string | null; reviewerName: string; tripMonth: string }

export async function publishedReviews(partnerId: string): Promise<PublishedReview[]> {
  const { data, error } = await supabase.from('partner_reviews').select('id, rating, comment, reviewer_name, trip_month')
    .eq('partner_id', partnerId).order('published_at', { ascending: false }).limit(50);
  fail(error);
  return ((data ?? []) as Row[]).map((r) => ({
    id: String(r.id), rating: Number(r.rating), comment: str(r.comment), reviewerName: String(r.reviewer_name), tripMonth: String(r.trip_month),
  }));
}

// ---------- Admin ----------

export interface AdminChauffeur {
  id: string; name: string; cityId: string | null; published: boolean; members: number; offers: number;
  licenceCheckedAt: string | null; insuranceCheckedAt: string | null;
}

export async function adminChauffeurs(): Promise<AdminChauffeur[]> {
  const { data, error } = await supabase.rpc('admin_chauffeurs');
  fail(error);
  return ((data ?? []) as Row[]).map((r) => ({
    id: String(r.id), name: String(r.name), cityId: str(r.city_id), published: !!r.published, members: Number(r.members),
    offers: Number(r.offers), licenceCheckedAt: str(r.licence_checked_at), insuranceCheckedAt: str(r.insurance_checked_at),
  }));
}

export async function adminCreateChauffeur(i: { name: string; cityId: string; contactEmail: string; memberEmail: string }): Promise<string> {
  const { data, error } = await supabase.rpc('admin_create_chauffeur', {
    _name: i.name.trim(), _city_id: i.cityId, _contact_email: i.contactEmail.trim(), _member_email: i.memberEmail.trim(),
  });
  fail(error);
  return String(data);
}

export async function setChauffeurPublished(partnerId: string, published: boolean): Promise<void> {
  const { error } = await supabase.from('partners').update({ published }).eq('id', partnerId);
  fail(error);
}

/** Admin only (the database ignores this field for anyone else). */
export async function markChecked(partnerId: string, field: 'licence' | 'insurance'): Promise<void> {
  const col = field === 'licence' ? 'licence_checked_at' : 'insurance_checked_at';
  const { error } = await supabase.from('chauffeur_profiles').update({ [col]: new Date().toISOString() }).eq('partner_id', partnerId);
  fail(error);
}

export async function listExternalRatings(partnerId: string): Promise<ExternalRating[]> {
  const { data, error } = await supabase.from('external_ratings').select('*').eq('partner_id', partnerId).order('platform');
  fail(error);
  return ((data ?? []) as Row[]).map(toExternalRating);
}

export async function saveExternalRating(r: ExternalRating): Promise<void> {
  const { error } = await supabase.from('external_ratings').upsert({
    partner_id: r.partnerId, platform: r.platform, platform_name: r.platform === 'other' ? r.platformName?.trim() || null : null,
    score: r.score, scale: r.scale, review_count: r.reviewCount, source_url: r.sourceUrl.trim(), checked_on: r.checkedOn,
  }, { onConflict: 'partner_id,platform' });
  fail(error);
}

export async function deleteExternalRating(id: string): Promise<void> {
  const { error } = await supabase.from('external_ratings').delete().eq('id', id);
  fail(error);
}

export interface PendingReview { ref: string; partnerName: string; rating: number; comment: string | null; firstName: string; startDate: string }

export async function pendingReviews(): Promise<PendingReview[]> {
  const { data, error } = await supabase.rpc('admin_pending_reviews');
  fail(error);
  return ((data ?? []) as Row[]).map((r) => ({
    ref: String(r.ref), partnerName: String(r.partner_name), rating: Number(r.rating), comment: str(r.rating_comment),
    firstName: String(r.first_name ?? ''), startDate: String(r.start_date),
  }));
}

export async function moderateReview(ref: string, decision: 'publish' | 'hide'): Promise<void> {
  const { error } = await supabase.rpc('moderate_booking_review', { _ref: ref, _decision: decision });
  fail(error);
}
