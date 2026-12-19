// MSJ-511 + MSJ-512 (Viator benchmark): cancellation terms and practical facts of a partner offer (listings row).
// Everything here comes from what the partner entered (migration 20261219000100). A missing value is hidden, or for the
// cancellation terms shown as "confirmed by the partner": the site never picks a policy or a duration for them.
import type { Lang } from './i18n';

export const CANCELLATION_POLICIES = ['free_24h', 'free_48h', 'free_72h', 'non_refundable'] as const;
export type CancellationPolicy = (typeof CANCELLATION_POLICIES)[number];

export const GROUP_TYPES = ['private', 'small_group', 'shared'] as const;
export type GroupType = (typeof GROUP_TYPES)[number];

export const isCancellationPolicy = (v: unknown): v is CancellationPolicy =>
  typeof v === 'string' && (CANCELLATION_POLICIES as readonly string[]).includes(v);
export const isGroupType = (v: unknown): v is GroupType =>
  typeof v === 'string' && (GROUP_TYPES as readonly string[]).includes(v);

export interface OfferFacts {
  cancellation: CancellationPolicy | null;
  durationMinutes: number | null;
  included: string | null;
  notIncluded: string | null;
  groupType: GroupType | null;
  accessibility: string | null;
}

export const NO_FACTS: OfferFacts = {
  cancellation: null, durationMinutes: null, included: null, notIncluded: null, groupType: null, accessibility: null,
};

const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** Reads the columns of a listings row defensively (unknown values become null, so they are hidden). */
export function toOfferFacts(r: Record<string, unknown>): OfferFacts {
  const d = Number(r.duration_minutes);
  return {
    cancellation: isCancellationPolicy(r.cancellation_policy) ? r.cancellation_policy : null,
    durationMinutes: r.duration_minutes !== null && r.duration_minutes !== undefined && Number.isInteger(d) && d >= 15 && d <= 20160 ? d : null,
    included: text(r.included, 500),
    notIncluded: text(r.not_included, 500),
    groupType: isGroupType(r.group_type) ? r.group_type : null,
    accessibility: text(r.accessibility, 300),
  };
}

/** The same facts as database columns, for an insert or update (empty text becomes null). */
export function offerFactsColumns(f: OfferFacts) {
  return {
    cancellation_policy: f.cancellation,
    duration_minutes: f.durationMinutes,
    included: f.included?.trim() || null,
    not_included: f.notIncluded?.trim() || null,
    group_type: f.groupType,
    accessibility: f.accessibility?.trim() || null,
  };
}

/** True when at least one practical fact (not the cancellation terms) was given. */
export const hasPracticalFacts = (f: OfferFacts) =>
  f.durationMinutes !== null || !!f.included || !!f.notIncluded || f.groupType !== null || !!f.accessibility;

/** Hours typed in the console (for example "2.5") → whole minutes in the allowed range, or null. */
export function minutesFromHours(v: string): number | null {
  if (!v.trim()) return null;
  const h = Number(v.replace(',', '.'));
  if (!Number.isFinite(h) || h <= 0) return null;
  const m = Math.round(h * 60);
  return m >= 15 && m <= 20160 ? m : null;
}

const UNITS: Record<Lang, { d: string; h: string; min: string }> = {
  en: { d: 'd', h: 'h', min: 'min' },
  fr: { d: 'j', h: 'h', min: 'min' },
  es: { d: 'd', h: 'h', min: 'min' },
  ar: { d: 'يوم', h: 'ساعة', min: 'دقيقة' },
};

/** "2 h 30 min", "3 d", "45 min". Days only from 24 h on, so a full-day tour reads "8 h", not "0 d 8 h". */
export function durationText(minutes: number, lang: Lang = 'en'): string {
  const u = UNITS[lang] ?? UNITS.en;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} ${u.d}`);
  if (hours) parts.push(`${hours} ${u.h}`);
  if (mins) parts.push(`${mins} ${u.min}`);
  return parts.join(' ');
}

const CANCEL_TEXT: Record<Lang, Record<CancellationPolicy | 'unknown', string>> = {
  en: {
    free_24h: 'Free cancellation up to 24 hours before',
    free_48h: 'Free cancellation up to 48 hours before',
    free_72h: 'Free cancellation up to 72 hours before',
    non_refundable: 'No refund once the booking is confirmed',
    unknown: 'Cancellation terms confirmed by the partner',
  },
  fr: {
    free_24h: 'Annulation gratuite jusqu’à 24 heures avant',
    free_48h: 'Annulation gratuite jusqu’à 48 heures avant',
    free_72h: 'Annulation gratuite jusqu’à 72 heures avant',
    non_refundable: 'Aucun remboursement une fois la réservation confirmée',
    unknown: 'Conditions d’annulation confirmées par le partenaire',
  },
  es: {
    free_24h: 'Cancelación gratuita hasta 24 horas antes',
    free_48h: 'Cancelación gratuita hasta 48 horas antes',
    free_72h: 'Cancelación gratuita hasta 72 horas antes',
    non_refundable: 'Sin reembolso una vez confirmada la reserva',
    unknown: 'Condiciones de cancelación confirmadas por el socio',
  },
  ar: {
    free_24h: 'إلغاء مجاني حتى 24 ساعة قبل الموعد',
    free_48h: 'إلغاء مجاني حتى 48 ساعة قبل الموعد',
    free_72h: 'إلغاء مجاني حتى 72 ساعة قبل الموعد',
    non_refundable: 'لا استرجاع للمبلغ بعد تأكيد الحجز',
    unknown: 'يؤكد الشريك شروط الإلغاء',
  },
};

/** The traveller-facing sentence for a policy; `null` (not given) says the partner confirms the terms. */
export function cancellationText(p: CancellationPolicy | null | undefined, lang: Lang = 'en'): string {
  const dict = CANCEL_TEXT[lang] ?? CANCEL_TEXT.en;
  return dict[p && isCancellationPolicy(p) ? p : 'unknown'];
}

/** True for a policy that lets the traveller cancel for free (shown in green). */
export const isFreeCancellation = (p: CancellationPolicy | null | undefined) => !!p && p.startsWith('free_');
