import type { BookingRequestRecord, BookingStatus } from './bookingRequest';
import { BOOKING_REQUESTS_KEY, readBookingRequests } from './bookingRequest';
import { BOOKING_REQUESTS_CHANGED_EVENT } from './myBookings';
import type { Lang } from './experienceTaxonomy';

// MSJ-422: traveler confirmation and Digital Trip Pass. No payment is taken: the traveler pays on site.
export type ConfirmError = 'not_found' | 'wrong_status';
export type ConfirmResult = { ok: true; record: BookingRequestRecord } | { ok: false; error: ConfirmError };

const emitChanged = (): void => {
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BOOKING_REQUESTS_CHANGED_EVENT));
  }
};

const transition = (
  id: string,
  from: BookingStatus,
  to: BookingStatus,
  patch: (r: BookingRequestRecord) => BookingRequestRecord,
): ConfirmResult => {
  const all = readBookingRequests();
  const idx = all.findIndex(r => r.id === id);
  if (idx < 0) return { ok: false, error: 'not_found' };
  if (all[idx].status !== from) return { ok: false, error: 'wrong_status' };
  const record = patch({ ...all[idx], status: to });
  const next = [...all];
  next[idx] = record;
  window.localStorage.setItem(BOOKING_REQUESTS_KEY, JSON.stringify(next));
  emitChanged();
  return { ok: true, record };
};

// Host approved: the traveler confirms, the card becomes a Trip Pass.
export const confirmBooking = (id: string): ConfirmResult =>
  transition(id, 'approved', 'confirmed', r => ({ ...r, confirmedAt: new Date().toISOString() }));

// Host proposed another time/date: accepting applies the proposed dates and confirms.
export const acceptProposal = (id: string): ConfirmResult =>
  transition(id, 'time_proposed', 'confirmed', r => {
    const h = r.hostResponse;
    const form = h && h.startDate ? { ...r.form, startDate: h.startDate, endDate: h.endDate ?? '' } : r.form;
    return { ...r, form, confirmedAt: new Date().toISOString() };
  });

export const declineProposal = (id: string): ConfirmResult =>
  transition(id, 'time_proposed', 'declined', r => r);

const pad = (n: number): string => String(n).padStart(2, '0');
const compact = (iso: string): string => iso.replace(/-/g, '');

// iCalendar all-day dates: DTEND is exclusive, so the last day is shifted by one.
export const nextDay = (iso: string): string => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
};

const esc = (t: string): string =>
  t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export const buildIcs = (r: BookingRequestRecord): string => {
  const start = r.form.startDate;
  const end = r.form.endDate || r.form.startDate;
  const title = r.items.length ? r.items.map(i => i.name).join(', ') : r.source.name || 'Trip';
  const where = [r.items[0]?.name, r.items[0]?.city].filter(Boolean).join(', ');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Morocco AI Tour//Trip Pass//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${r.id}@morocco-ai-tour`,
    `DTSTAMP:${(r.confirmedAt || r.createdAt || new Date().toISOString()).replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;VALUE=DATE:${compact(start)}`,
    `DTEND;VALUE=DATE:${nextDay(end)}`,
    `SUMMARY:${esc('Trip Pass: ' + title)}`,
    `DESCRIPTION:${esc(`Reference ${r.id}. Guests: ${r.form.guests}. Pay on site.`)}`,
  ];
  if (where) lines.push(`LOCATION:${esc(where)}`);
  lines.push('STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
};

export const icsFileName = (r: BookingRequestRecord): string => `trip-pass-${r.id}.ics`;

// No coordinates are stored with a request: the pin is an OpenStreetMap search on the place name and city.
export const mapUrl = (r: BookingRequestRecord): string => {
  const q = [r.items[0]?.name, r.items[0]?.city, 'Morocco'].filter(Boolean).join(', ');
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}`;
};

// No host number is stored with a request: the link opens WhatsApp with the message ready, the traveler picks the contact.
export const whatsappUrl = (r: BookingRequestRecord, lang: Lang): string => {
  const title = r.items.length ? r.items.map(i => i.name).join(', ') : r.source.name || '';
  const text = PASS_COPY[lang].whatsappMessage.replace('{ref}', r.id).replace('{item}', title);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
};

export interface PassCopy {
  confirmCta: string; acceptCta: string; declineCta: string; declined: string; passTitle: string;
  confirmedBadge: string; payOnSite: string; map: string; whatsapp: string; calendar: string; whatsappMessage: string;
}

export const PASS_COPY: Record<Lang, PassCopy> = {
  en: {
    confirmCta: 'Confirm My Reservation (Pay On-Site)', acceptCta: 'Accept New Time & Confirm', declineCta: 'Decline',
    declined: 'You declined the proposed time. Nothing was charged.', passTitle: 'Digital Trip Pass', confirmedBadge: 'Confirmed',
    payOnSite: 'Show this pass on arrival. You pay on site.', map: 'Map pin (OpenStreetMap)', whatsapp: 'Message host on WhatsApp', calendar: 'Add to calendar (.ics)',
    whatsappMessage: 'Hello, I am confirming my booking {ref} for {item}.',
  },
  fr: {
    confirmCta: 'Confirmer ma réservation (paiement sur place)', acceptCta: 'Accepter le nouvel horaire et confirmer', declineCta: 'Refuser',
    declined: 'Vous avez refusé l’horaire proposé. Rien n’a été prélevé.', passTitle: 'Pass voyage numérique', confirmedBadge: 'Confirmée',
    payOnSite: 'Présentez ce pass à l’arrivée. Vous payez sur place.', map: 'Repère sur la carte (OpenStreetMap)', whatsapp: 'Écrire à l’hôte sur WhatsApp', calendar: 'Ajouter au calendrier (.ics)',
    whatsappMessage: 'Bonjour, je confirme ma réservation {ref} pour {item}.',
  },
  ar: {
    confirmCta: 'تأكيد حجزي (الدفع في المكان)', acceptCta: 'قبول الموعد الجديد والتأكيد', declineCta: 'رفض',
    declined: 'لقد رفضت الموعد المقترح. لم يتم خصم أي مبلغ.', passTitle: 'بطاقة الرحلة الرقمية', confirmedBadge: 'مؤكد',
    payOnSite: 'اعرض هذه البطاقة عند الوصول. تدفع في المكان.', map: 'موقع على الخريطة (OpenStreetMap)', whatsapp: 'راسل المضيف عبر واتساب', calendar: 'إضافة إلى التقويم (.ics)',
    whatsappMessage: 'مرحبا، أؤكد حجزي {ref} لـ {item}.',
  },
};
