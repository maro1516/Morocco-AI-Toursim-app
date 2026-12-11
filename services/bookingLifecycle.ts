// MSJ-412 (MSJ-421/422/423): what happens after a request is sent.
//   Host (or admin) answers  → approved | time_proposed | declined      (RPC host_respond_booking)
//   Traveller answers        → confirmed | cancelled                    (RPC traveler_respond_booking)
//   Confirmed                → Digital Trip Pass (map pin, WhatsApp, .ics) + 2 cross-sells in the same city
//   After the last day       → rating card (RPC rate_booking)
// Every transition is checked by the database (migration 054); the browser only shows the result.
import { supabase, isSupabaseConfigured } from './supabaseClient';
import type { BookingRequestKind, BookingRequestRecord, BookingStatus, RequestItem } from './bookingRequest';
import type { Lang } from './experienceTaxonomy';
import { buildCatalog, type CatalogItem } from './catalog';
import { slugify } from './slug';

export const HOST_REVIEW_PATH = '/partner/review';

const call = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
  if (!isSupabaseConfigured) throw new Error('booking service is not configured');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
};

// ---- Traveller ----
export type TravelerAction = 'confirm' | 'accept_time' | 'decline_time' | 'cancel';
export const travelerRespond = (token: string, action: TravelerAction) =>
  call<BookingStatus>('traveler_respond_booking', { _token: token, _action: action });
export const rateBooking = (token: string, rating: number, comment: string) =>
  call<null>('rate_booking', { _token: token, _rating: rating, _comment: comment.trim() || null });

/** Actions the traveller can take now; the server checks them again. */
export const travelerActions = (r: Pick<BookingRequestRecord, 'status' | 'token'>): TravelerAction[] => {
  if (!r.token) return [];
  if (r.status === 'approved') return ['confirm', 'cancel'];
  if (r.status === 'time_proposed') return ['accept_time', 'decline_time'];
  if (r.status === 'requested') return ['cancel'];
  return [];
};

const lastDay = (r: BookingRequestRecord) => r.form.endDate || r.form.startDate;
const todayIso = (now = new Date()) => now.toISOString().slice(0, 10);
export const isTripOver = (r: BookingRequestRecord, now = new Date()) => !!lastDay(r) && lastDay(r) < todayIso(now);
export const canRate = (r: BookingRequestRecord, now = new Date()) =>
  r.status === 'confirmed' && !!r.token && !r.rated && isTripOver(r, now);

// ---- Trip Pass ----
const pad = (n: number) => String(n).padStart(2, '0');
const compact = (iso: string) => iso.replace(/-/g, '');
/** iCalendar all-day DTEND is exclusive: the day after the last day. */
export const nextDay = (iso: string): string => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
};
const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const title = (r: BookingRequestRecord) => r.items.map(i => i.name).join(', ') || r.source.name || r.id;

export const buildIcs = (r: BookingRequestRecord): string => {
  const start = r.form.startDate;
  const end = lastDay(r);
  const where = [r.meetingPoint, r.items[0]?.city, 'Morocco'].filter(Boolean).join(', ');
  const stamp = (r.confirmedAt || r.createdAt).replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Morocco AI Tour//Trip Pass//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${r.id}@moroccoaitour.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(start)}`, `DTEND;VALUE=DATE:${nextDay(end)}`,
    `SUMMARY:${esc('Trip Pass: ' + title(r))}`,
    `DESCRIPTION:${esc(`Reference ${r.id}. Guests: ${r.form.guests}. Pay on site.`)}`,
    `LOCATION:${esc(where)}`, 'STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n') + '\r\n';
};

/** No coordinates are stored with a request: the pin is an OpenStreetMap search on the meeting point or place and city. */
export const mapUrl = (r: BookingRequestRecord): string => {
  const q = [r.meetingPoint || r.items[0]?.name, r.items[0]?.city, 'Morocco'].filter(Boolean).join(', ');
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}`;
};

/** WhatsApp link: to the host's number when the host gave one, otherwise the traveller picks the contact. */
export const whatsappUrl = (r: BookingRequestRecord, message: string): string => {
  const text = encodeURIComponent(message.replace('{ref}', r.id).replace('{item}', title(r)));
  const digits = (r.hostWhatsapp ?? '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
};

// ---- Cross-sells (MSJ-423) ----
/** Two catalogue items in the booking's city, of another kind than what was booked. No prices are shown. */
export const crossSells = (r: BookingRequestRecord, catalog: CatalogItem[] = buildCatalog([])): CatalogItem[] => {
  const city = r.items.find(i => i.city)?.city;
  if (!city) return [];
  const slug = slugify(city);
  const booked = new Set(r.items.map((i: RequestItem) => i.id));
  const inCity = catalog.filter(c => c.citySlug === slug && !booked.has(c.id));
  const preferRiads = r.source.kind !== 'riad';
  const sorted = [...inCity].sort((a, b) => Number((b.category === 'riads') === preferRiads) - Number((a.category === 'riads') === preferRiads));
  return sorted.slice(0, 2);
};

// ---- Host (MSJ-421) ----
export interface HostView {
  ref: string; status: BookingStatus; kind: BookingRequestKind; items: RequestItem[]; start_date: string; end_date: string | null;
  guests: number; notes: string | null; first_name: string; lang: Lang; host_note: string | null; meeting_point: string | null;
  proposed_start: string | null; proposed_end: string | null; created_at: string;
}
export interface PendingRow {
  ref: string; status: BookingStatus; kind: string; items: RequestItem[]; start_date: string; end_date: string | null; guests: number;
  first_name: string; created_at: string; has_host_link: boolean;
}
export type HostAction = 'approve' | 'propose' | 'decline';
export interface HostAnswer { note?: string; meetingPoint?: string; whatsapp?: string; proposedStart?: string; proposedEnd?: string }

export const parseHostReviewParams = (pathname: string, search: string): { open: boolean; token?: string; ref?: string } => {
  if ((pathname || '').replace(/\/+$/, '') !== HOST_REVIEW_PATH) return { open: false };
  const p = new URLSearchParams(search);
  return { open: true, token: p.get('token') ?? undefined, ref: p.get('ref') ?? undefined };
};
export const hostReviewLink = (origin: string, token: string) => `${origin}${HOST_REVIEW_PATH}?token=${encodeURIComponent(token)}`;

export const loadHostView = async (by: { token?: string; ref?: string }): Promise<HostView | null> => {
  const rows = await call<HostView[]>('host_booking_request', { _token: by.token ?? null, _ref: by.ref ?? null });
  return rows?.[0] ?? null;
};
export const hostRespond = (by: { token?: string; ref?: string }, action: HostAction, a: HostAnswer) =>
  call<BookingStatus>('host_respond_booking', {
    _token: by.token ?? null, _ref: by.token ? null : by.ref ?? null, _action: action,
    _note: a.note?.trim() || null, _meeting_point: a.meetingPoint?.trim() || null, _whatsapp: a.whatsapp?.trim() || null,
    _proposed_start: a.proposedStart || null, _proposed_end: a.proposedEnd || null,
  });
export const loadPending = () => call<PendingRow[]>('admin_pending_booking_requests', {});
export const issueHostToken = (ref: string) => call<string>('issue_host_review_token', { _ref: ref });

/** Client-side check before sending; the server repeats it. */
export const validateHostAnswer = (action: HostAction, a: HostAnswer, today = todayIso()): 'reason' | 'date' | null => {
  if (action === 'approve') return null;
  if (!a.note?.trim()) return 'reason';
  if (action === 'propose' && (!a.proposedStart || a.proposedStart < today || (a.proposedEnd && a.proposedEnd < a.proposedStart))) return 'date';
  return null;
};

// ---- Copy ----
export interface LifecycleCopy {
  confirm: string; acceptTime: string; declineTime: string; cancel: string; working: string; failed: string;
  passTitle: string; confirmedBadge: string; meetingPoint: string; payOnSite: string; map: string; whatsapp: string; calendar: string;
  whatsappMessage: string; alsoInCity: string; see: string;
  rateTitle: string; rateBody: string; rateComment: string; rateSend: string; rateThanks: string; stars: string;
  host: {
    title: string; adminTitle: string; badLink: string; adminOnly: string; empty: string; traveller: string; notes: string;
    approve: string; propose: string; decline: string; note: string; reasonNote: string; meetingPoint: string; whatsapp: string;
    newStart: string; newEnd: string; send: string; done: string; errReason: string; errDate: string; alreadyAnswered: string;
    copyHostLink: string; copied: string; answerHere: string; back: string;
  };
}

export const LIFECYCLE_COPY: Record<Lang, LifecycleCopy> = {
  en: {
    confirm: 'Confirm my reservation (pay on site)', acceptTime: 'Accept new dates and confirm', declineTime: 'Decline the new dates', cancel: 'Cancel request',
    working: 'Saving…', failed: 'Not saved: {msg}. Please try again.',
    passTitle: 'Digital Trip Pass', confirmedBadge: 'Confirmed', meetingPoint: 'Meeting point',
    payOnSite: 'Show this pass on arrival. You pay on site; nothing was charged online.', map: 'Map pin (OpenStreetMap)',
    whatsapp: 'Message the host on WhatsApp', calendar: 'Add to calendar (.ics)', whatsappMessage: 'Hello, this is about my booking {ref} for {item}.',
    alsoInCity: 'Also in {city}', see: 'See',
    rateTitle: 'Share your experience', rateBody: 'How was your trip? Your rating helps the host and other travellers.', rateComment: 'A few words (optional)',
    rateSend: 'Send my rating', rateThanks: 'Thank you for your rating.', stars: '{n} out of 5',
    host: {
      title: 'Booking request', adminTitle: 'Requests waiting for an answer', badLink: 'This link is not valid or has been replaced. Ask the team for a new one.',
      adminOnly: 'Sign in with an admin account to see the requests.', empty: 'No request is waiting for an answer.', traveller: 'Traveller', notes: 'Notes',
      approve: 'Approve availability', propose: 'Propose new dates', decline: 'Decline', note: 'Message to the traveller (optional)', reasonNote: 'Reason (required)',
      meetingPoint: 'Meeting point (optional)', whatsapp: 'Your WhatsApp number (optional)', newStart: 'New start date', newEnd: 'New end date (optional)',
      send: 'Send answer', done: 'Answer sent. The traveller sees it in My Bookings.', errReason: 'Please give a reason.', errDate: 'Choose a valid date, today or later.',
      alreadyAnswered: 'This request was already answered: {status}.', copyHostLink: 'Copy host link', copied: 'Link copied', answerHere: 'Answer', back: 'Back to the list',
    },
  },
  fr: {
    confirm: 'Confirmer ma réservation (paiement sur place)', acceptTime: 'Accepter les nouvelles dates et confirmer', declineTime: 'Refuser les nouvelles dates', cancel: 'Annuler la demande',
    working: 'Enregistrement…', failed: 'Non enregistré : {msg}. Réessayez.',
    passTitle: 'Pass voyage numérique', confirmedBadge: 'Confirmée', meetingPoint: 'Point de rendez-vous',
    payOnSite: 'Présentez ce pass à l’arrivée. Vous payez sur place ; rien n’a été débité en ligne.', map: 'Repère sur la carte (OpenStreetMap)',
    whatsapp: 'Écrire à l’hôte sur WhatsApp', calendar: 'Ajouter au calendrier (.ics)', whatsappMessage: 'Bonjour, je vous écris au sujet de ma réservation {ref} pour {item}.',
    alsoInCity: 'Aussi à {city}', see: 'Voir',
    rateTitle: 'Partagez votre expérience', rateBody: 'Comment s’est passé votre voyage ? Votre note aide l’hôte et les autres voyageurs.', rateComment: 'Quelques mots (facultatif)',
    rateSend: 'Envoyer ma note', rateThanks: 'Merci pour votre note.', stars: '{n} sur 5',
    host: {
      title: 'Demande de réservation', adminTitle: 'Demandes en attente de réponse', badLink: 'Ce lien n’est pas valide ou a été remplacé. Demandez-en un nouveau à l’équipe.',
      adminOnly: 'Connectez-vous avec un compte admin pour voir les demandes.', empty: 'Aucune demande en attente.', traveller: 'Voyageur', notes: 'Remarques',
      approve: 'Confirmer la disponibilité', propose: 'Proposer d’autres dates', decline: 'Refuser', note: 'Message au voyageur (facultatif)', reasonNote: 'Motif (obligatoire)',
      meetingPoint: 'Point de rendez-vous (facultatif)', whatsapp: 'Votre numéro WhatsApp (facultatif)', newStart: 'Nouvelle date de début', newEnd: 'Nouvelle date de fin (facultatif)',
      send: 'Envoyer la réponse', done: 'Réponse envoyée. Le voyageur la voit dans Mes réservations.', errReason: 'Indiquez un motif.', errDate: 'Choisissez une date valide, aujourd’hui ou plus tard.',
      alreadyAnswered: 'Cette demande a déjà reçu une réponse : {status}.', copyHostLink: 'Copier le lien hôte', copied: 'Lien copié', answerHere: 'Répondre', back: 'Retour à la liste',
    },
  },
  ar: {
    confirm: 'تأكيد حجزي (الدفع في المكان)', acceptTime: 'قبول التواريخ الجديدة والتأكيد', declineTime: 'رفض التواريخ الجديدة', cancel: 'إلغاء الطلب',
    working: 'جارٍ الحفظ…', failed: 'لم يُحفظ: {msg}. حاول مرة أخرى.',
    passTitle: 'بطاقة الرحلة الرقمية', confirmedBadge: 'مؤكد', meetingPoint: 'نقطة اللقاء',
    payOnSite: 'اعرض هذه البطاقة عند الوصول. تدفع في المكان، ولم يُخصم أي مبلغ عبر الإنترنت.', map: 'الموقع على الخريطة (أوبن ستريت ماب)',
    whatsapp: 'راسل المضيف عبر واتساب', calendar: 'أضف إلى التقويم (ics.)', whatsappMessage: 'مرحبا، أكتب بخصوص حجزي {ref} لـ {item}.',
    alsoInCity: 'أيضا في {city}', see: 'عرض',
    rateTitle: 'شارك تجربتك', rateBody: 'كيف كانت رحلتك؟ تقييمك يساعد المضيف والمسافرين الآخرين.', rateComment: 'بضع كلمات (اختياري)',
    rateSend: 'أرسل تقييمي', rateThanks: 'شكرا على تقييمك.', stars: '{n} من 5',
    host: {
      title: 'طلب حجز', adminTitle: 'طلبات بانتظار الرد', badLink: 'هذا الرابط غير صالح أو تم استبداله. اطلب رابطا جديدا من الفريق.',
      adminOnly: 'سجّل الدخول بحساب مشرف لرؤية الطلبات.', empty: 'لا توجد طلبات بانتظار الرد.', traveller: 'المسافر', notes: 'ملاحظات',
      approve: 'تأكيد التوفر', propose: 'اقتراح تواريخ أخرى', decline: 'رفض', note: 'رسالة إلى المسافر (اختياري)', reasonNote: 'السبب (إلزامي)',
      meetingPoint: 'نقطة اللقاء (اختياري)', whatsapp: 'رقم واتساب الخاص بك (اختياري)', newStart: 'تاريخ البداية الجديد', newEnd: 'تاريخ النهاية الجديد (اختياري)',
      send: 'أرسل الرد', done: 'تم إرسال الرد. يراه المسافر في حجوزاتي.', errReason: 'يرجى ذكر السبب.', errDate: 'اختر تاريخا صالحا، اليوم أو بعده.',
      alreadyAnswered: 'تم الرد على هذا الطلب: {status}.', copyHostLink: 'انسخ رابط المضيف', copied: 'نُسخ الرابط', answerHere: 'رد', back: 'العودة إلى القائمة',
    },
  },
};
