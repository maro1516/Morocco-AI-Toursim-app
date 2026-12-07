import type { BookingRequestRecord } from './bookingRequest';
import type { Lang } from './experienceTaxonomy';

// MSJ-420: booking request tracker (My Bookings). Reads the requests saved by MSJ-419.
export const OPEN_MY_BOOKINGS_EVENT = 'mat_open_my_bookings';
export const BOOKING_REQUESTS_CHANGED_EVENT = 'mat_booking_requests_changed';
export const BOOKING_TOKENS_KEY = 'mat_booking_tokens';

export type StepKey = 'requested' | 'approval' | 'confirmed';
export type StepState = 'done' | 'current' | 'todo';
export interface Step { key: StepKey; state: StepState }

export const openMyBookings = (): void => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_MY_BOOKINGS_EVENT));
};

// pending / time_proposed -> approval step still open (host reply or new agreement); approved -> waiting for the traveler; confirmed -> all done.
export const stepsFor = (status: string): Step[] => {
  const states: StepState[] =
    status === 'confirmed' ? ['done', 'done', 'done']
    : status === 'approved' ? ['done', 'done', 'current']
    : status === 'declined' ? ['done', 'todo', 'todo']
    : ['done', 'current', 'todo'];
  const keys: StepKey[] = ['requested', 'approval', 'confirmed'];
  return keys.map((key, i) => ({ key, state: states[i] }));
};

export const nightsBetween = (start?: string, end?: string): number => {
  if (!start || !end) return 0;
  const a = Date.parse(start + 'T00:00:00Z');
  const b = Date.parse(end + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 0;
  return Math.round((b - a) / 86400000);
};

// Non-binding estimate, paid on site. Null when the host has to quote (no price on the source).
export const estimateOnSite = (r: BookingRequestRecord): number | null => {
  const price = r.source?.price;
  if (typeof price !== 'number' || price <= 0) return null;
  if (r.source.kind === 'riad') {
    const n = nightsBetween(r.form.startDate, r.form.endDate);
    return price * Math.max(1, n);
  }
  return price * Math.max(1, r.form.guests);
};

const randomToken = (): string => {
  const bytes = new Uint8Array(12);
  const c: any = (globalThis as any).crypto;
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
};

const readTokens = (): Record<string, string> => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BOOKING_TOKENS_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const ensureToken = (id: string): string => {
  const tokens = readTokens();
  if (!tokens[id]) {
    tokens[id] = randomToken();
    try { window.localStorage.setItem(BOOKING_TOKENS_KEY, JSON.stringify(tokens)); } catch { /* ignore */ }
  }
  return tokens[id];
};

export const verifyToken = (id: string, token: string | null | undefined): boolean => {
  if (!id || !token) return false;
  return readTokens()[id] === token;
};

export const buildMagicLink = (origin: string, id: string): string =>
  `${origin}/?view=my-bookings&ref=${encodeURIComponent(id)}&token=${ensureToken(id)}`;

export interface MyBookingsParams { open: boolean; ref?: string; token?: string }

export const parseMyBookingsParams = (search: string): MyBookingsParams => {
  const p = new URLSearchParams(search);
  if (p.get('view') !== 'my-bookings') return { open: false };
  return { open: true, ref: p.get('ref') ?? undefined, token: p.get('token') ?? undefined };
};

export interface MyBookingsCopy {
  link: string; title: string; empty: string; reference: string; dates: string; guests: string; items: string;
  estimate: string; quoted: string; payOnSite: string; copyLink: string; copied: string; close: string;
  steps: Record<StepKey, string>; noticeOk: string; noticeBad: string; noticeOtherDevice: string;
}

export const MY_BOOKINGS_COPY: Record<Lang, MyBookingsCopy> = {
  en: {
    link: 'My Bookings', title: 'My Bookings', empty: 'No requests yet. Send a booking request and it will appear here.',
    reference: 'Reference', dates: 'Dates', guests: 'Guests', items: 'Requested',
    estimate: 'Estimated on site', quoted: 'Price quoted by the host', payOnSite: 'Nothing was charged. You pay on site after the host confirms.',
    copyLink: 'Copy private link', copied: 'Link copied', close: 'Close',
    steps: { requested: 'Requested', approval: 'Host approval', confirmed: 'Confirmed' },
    noticeOk: 'Private link verified.', noticeBad: 'This link is not valid.',
    noticeOtherDevice: 'This request is stored on the device where it was sent. Open the link there.',
  },
  fr: {
    link: 'Mes réservations', title: 'Mes réservations', empty: 'Aucune demande pour le moment. Envoyez une demande et elle apparaîtra ici.',
    reference: 'Référence', dates: 'Dates', guests: 'Voyageurs', items: 'Demandé',
    estimate: 'Estimation sur place', quoted: 'Prix communiqué par l’hôte', payOnSite: 'Rien n’a été prélevé. Vous payez sur place après la confirmation de l’hôte.',
    copyLink: 'Copier le lien privé', copied: 'Lien copié', close: 'Fermer',
    steps: { requested: 'Demandée', approval: 'Accord de l’hôte', confirmed: 'Confirmée' },
    noticeOk: 'Lien privé vérifié.', noticeBad: 'Ce lien n’est pas valide.',
    noticeOtherDevice: 'Cette demande est enregistrée sur l’appareil d’envoi. Ouvrez le lien là-bas.',
  },
  ar: {
    link: 'حجوزاتي', title: 'حجوزاتي', empty: 'لا توجد طلبات بعد. أرسل طلبا وسيظهر هنا.',
    reference: 'المرجع', dates: 'التواريخ', guests: 'الضيوف', items: 'المطلوب',
    estimate: 'تقدير الدفع في المكان', quoted: 'المضيف سيحدد السعر', payOnSite: 'لم يتم خصم أي مبلغ. تدفع في المكان بعد تأكيد المضيف.',
    copyLink: 'انسخ الرابط الخاص', copied: 'تم نسخ الرابط', close: 'إغلاق',
    steps: { requested: 'تم الطلب', approval: 'موافقة المضيف', confirmed: 'تم التأكيد' },
    noticeOk: 'تم التحقق من الرابط الخاص.', noticeBad: 'هذا الرابط غير صالح.',
    noticeOtherDevice: 'هذا الطلب محفوظ على الجهاز الذي أُرسل منه. افتح الرابط هناك.',
  },
};
