import type { BookingRequestRecord, HostResponse } from './bookingRequest';
import { BOOKING_REQUESTS_KEY, readBookingRequests } from './bookingRequest';
import { BOOKING_REQUESTS_CHANGED_EVENT } from './myBookings';
import type { Lang } from './experienceTaxonomy';

// MSJ-421: host approval. The host opens a private link, approves availability or proposes a new time/date.
export const HOST_TOKENS_KEY = 'mat_host_tokens';
export const TRAVELER_NOTICES_KEY = 'mat_traveler_notifications';
export const HOST_REVIEW_PATH = '/partner/review';

export interface TravelerNotice {
  id: string;
  requestId: string;
  kind: 'approved' | 'time_proposed';
  createdAt: string;
  read: boolean;
}

const randomToken = (): string => {
  const bytes = new Uint8Array(12);
  const c: any = (globalThis as any).crypto;
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
};

const readMap = (key: string): Record<string, string> => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const ensureHostToken = (id: string): string => {
  const tokens = readMap(HOST_TOKENS_KEY);
  if (!tokens[id]) {
    tokens[id] = randomToken();
    try { window.localStorage.setItem(HOST_TOKENS_KEY, JSON.stringify(tokens)); } catch { /* ignore */ }
  }
  return tokens[id];
};

export const verifyHostToken = (id: string, token: string | null | undefined): boolean => {
  if (!id || !token) return false;
  return readMap(HOST_TOKENS_KEY)[id] === token;
};

export const buildHostReviewLink = (origin: string, id: string): string =>
  `${origin}${HOST_REVIEW_PATH}?ref=${encodeURIComponent(id)}&token=${ensureHostToken(id)}`;

export interface HostReviewParams { open: boolean; ref?: string; token?: string }

export const parseHostReviewParams = (pathname: string, search: string): HostReviewParams => {
  const path = (pathname || '').replace(/\/+$/, '');
  if (path !== HOST_REVIEW_PATH) return { open: false };
  const p = new URLSearchParams(search);
  return { open: true, ref: p.get('ref') ?? undefined, token: p.get('token') ?? undefined };
};

export interface ProposalForm { startDate: string; endDate: string; reason: string }
export type ProposalErrorKey = 'required' | 'dates';
export type ProposalErrors = Partial<Record<keyof ProposalForm, ProposalErrorKey>>;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const validateProposal = (f: ProposalForm): ProposalErrors => {
  const e: ProposalErrors = {};
  if (!f.startDate) e.startDate = 'required';
  else if (!ISO_DATE.test(f.startDate)) e.startDate = 'dates';
  if (f.endDate && (!ISO_DATE.test(f.endDate) || f.endDate < f.startDate)) e.endDate = 'dates';
  if (!f.reason.trim()) e.reason = 'required';
  return e;
};

export type HostActionError = 'invalid_token' | 'not_found' | 'closed' | 'invalid';
export type HostActionResult = { ok: true; record: BookingRequestRecord } | { ok: false; error: HostActionError };

export const readNotices = (): TravelerNotice[] => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(TRAVELER_NOTICES_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeNotices = (list: TravelerNotice[]): void => {
  try { window.localStorage.setItem(TRAVELER_NOTICES_KEY, JSON.stringify(list)); } catch { /* ignore */ }
};

export const unreadNoticeRequestIds = (): string[] =>
  Array.from(new Set(readNotices().filter(n => !n.read).map(n => n.requestId)));

export const markNoticesRead = (): void => {
  const list = readNotices();
  if (list.some(n => !n.read)) writeNotices(list.map(n => ({ ...n, read: true })));
};

const emitChanged = (): void => {
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BOOKING_REQUESTS_CHANGED_EVENT));
  }
};

// Applies the host's answer, then leaves a notification for the traveler (shown in My Bookings).
const applyResponse = (id: string, token: string | null | undefined, response: HostResponse): HostActionResult => {
  if (!verifyHostToken(id, token)) return { ok: false, error: 'invalid_token' };
  const all = readBookingRequests();
  const idx = all.findIndex(r => r.id === id);
  if (idx < 0) return { ok: false, error: 'not_found' };
  if (all[idx].status === 'confirmed') return { ok: false, error: 'closed' };
  const record: BookingRequestRecord = {
    ...all[idx],
    status: response.type === 'approved' ? 'approved' : 'time_proposed',
    hostResponse: response,
  };
  const next = [...all];
  next[idx] = record;
  window.localStorage.setItem(BOOKING_REQUESTS_KEY, JSON.stringify(next));
  writeNotices([
    { id: 'N-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), requestId: id, kind: response.type, createdAt: response.at, read: false },
    ...readNotices(),
  ]);
  emitChanged();
  return { ok: true, record };
};

export const approveAvailability = (id: string, token: string | null | undefined, note: string): HostActionResult =>
  applyResponse(id, token, { type: 'approved', note: note.trim() || undefined, at: new Date().toISOString() });

export const proposeNewTime = (id: string, token: string | null | undefined, form: ProposalForm): HostActionResult => {
  if (Object.keys(validateProposal(form)).length > 0) return { ok: false, error: 'invalid' };
  return applyResponse(id, token, {
    type: 'time_proposed',
    startDate: form.startDate,
    endDate: form.endDate || undefined,
    reason: form.reason.trim(),
    at: new Date().toISOString(),
  });
};

export interface HostCopy {
  title: string; subtitle: string; request: string; traveler: string; dates: string; guests: string; notes: string; noNotes: string;
  meetingNote: string; meetingHint: string; approve: string; propose: string; proposeTitle: string;
  newStart: string; newEnd: string; reason: string; reasonHint: string; send: string; back: string;
  invalid: string; closed: string; notFound: string; doneApproved: string; doneProposed: string; language: string;
  errors: Record<ProposalErrorKey, string>;
  newReply: string; replyApproved: string; replyProposed: string; hostNote: string; proposedDates: string; proposedReason: string;
  copyHostLink: string; hostLinkCopied: string; hostLinkHint: string;
}

export const HOST_COPY: Record<Lang, HostCopy> = {
  en: {
    title: 'Review booking request', subtitle: 'Reply in one tap. The traveler is notified right away.',
    request: 'Request', traveler: 'Traveler', dates: 'Requested dates', guests: 'Guests', notes: 'Traveler notes', noNotes: 'No notes',
    meetingNote: 'Meeting point or note (optional)', meetingHint: 'Where to meet, arrival time, what to bring...',
    approve: 'Approve Availability', propose: 'Propose New Time/Date', proposeTitle: 'Propose another time or date',
    newStart: 'New start date', newEnd: 'New end date (optional)', reason: 'Reason', reasonHint: 'Fully booked that day, closed for a festival...',
    send: 'Send proposal', back: 'Back',
    invalid: 'This review link is not valid.', closed: 'This request is already confirmed and cannot be changed.',
    notFound: 'This request lives on the traveler’s device. Open the link there.',
    doneApproved: 'Availability approved. The traveler has been notified.', doneProposed: 'Proposal sent. The traveler has been notified.',
    language: 'Language',
    errors: { required: 'This field is required.', dates: 'Check the dates.' },
    newReply: 'New reply', replyApproved: 'The host approved availability.', replyProposed: 'The host proposed another time or date.',
    hostNote: 'Host note', proposedDates: 'Proposed dates', proposedReason: 'Reason',
    copyHostLink: 'Copy host review link', hostLinkCopied: 'Host link copied', hostLinkHint: 'Send this link to the host so they can reply.',
  },
  fr: {
    title: 'Examiner la demande', subtitle: 'Répondez en un geste. Le voyageur est prévenu aussitôt.',
    request: 'Demande', traveler: 'Voyageur', dates: 'Dates demandées', guests: 'Voyageurs', notes: 'Notes du voyageur', noNotes: 'Aucune note',
    meetingNote: 'Point de rendez-vous ou note (facultatif)', meetingHint: 'Lieu de rencontre, heure d’arrivée, quoi apporter...',
    approve: 'Approuver la disponibilité', propose: 'Proposer une autre date/heure', proposeTitle: 'Proposer une autre date ou heure',
    newStart: 'Nouvelle date de début', newEnd: 'Nouvelle date de fin (facultatif)', reason: 'Motif', reasonHint: 'Complet ce jour-là, fermé pour un festival...',
    send: 'Envoyer la proposition', back: 'Retour',
    invalid: 'Ce lien d’examen n’est pas valide.', closed: 'Cette demande est déjà confirmée et ne peut plus être modifiée.',
    notFound: 'Cette demande est enregistrée sur l’appareil du voyageur. Ouvrez le lien là-bas.',
    doneApproved: 'Disponibilité approuvée. Le voyageur a été prévenu.', doneProposed: 'Proposition envoyée. Le voyageur a été prévenu.',
    language: 'Langue',
    errors: { required: 'Ce champ est obligatoire.', dates: 'Vérifiez les dates.' },
    newReply: 'Nouvelle réponse', replyApproved: 'L’hôte a approuvé la disponibilité.', replyProposed: 'L’hôte propose une autre date ou heure.',
    hostNote: 'Note de l’hôte', proposedDates: 'Dates proposées', proposedReason: 'Motif',
    copyHostLink: 'Copier le lien de l’hôte', hostLinkCopied: 'Lien de l’hôte copié', hostLinkHint: 'Envoyez ce lien à l’hôte pour qu’il réponde.',
  },
  ar: {
    title: 'مراجعة طلب الحجز', subtitle: 'ردّ بنقرة واحدة. يتم إشعار المسافر فورا.',
    request: 'الطلب', traveler: 'المسافر', dates: 'التواريخ المطلوبة', guests: 'الضيوف', notes: 'ملاحظات المسافر', noNotes: 'لا توجد ملاحظات',
    meetingNote: 'نقطة اللقاء أو ملاحظة (اختياري)', meetingHint: 'مكان اللقاء، وقت الوصول، ما يجب إحضاره...',
    approve: 'الموافقة على التوفر', propose: 'اقتراح وقت/تاريخ جديد', proposeTitle: 'اقتراح وقت أو تاريخ آخر',
    newStart: 'تاريخ البداية الجديد', newEnd: 'تاريخ النهاية الجديد (اختياري)', reason: 'السبب', reasonHint: 'ممتلئ في ذلك اليوم، مغلق بسبب مهرجان...',
    send: 'إرسال الاقتراح', back: 'رجوع',
    invalid: 'رابط المراجعة هذا غير صالح.', closed: 'تم تأكيد هذا الطلب ولا يمكن تعديله.',
    notFound: 'هذا الطلب محفوظ على جهاز المسافر. افتح الرابط هناك.',
    doneApproved: 'تمت الموافقة على التوفر. تم إشعار المسافر.', doneProposed: 'تم إرسال الاقتراح. تم إشعار المسافر.',
    language: 'اللغة',
    errors: { required: 'هذا الحقل مطلوب.', dates: 'تحقق من التواريخ.' },
    newReply: 'رد جديد', replyApproved: 'وافق المضيف على التوفر.', replyProposed: 'اقترح المضيف وقتا أو تاريخا آخر.',
    hostNote: 'ملاحظة المضيف', proposedDates: 'التواريخ المقترحة', proposedReason: 'السبب',
    copyHostLink: 'انسخ رابط المضيف', hostLinkCopied: 'تم نسخ رابط المضيف', hostLinkHint: 'أرسل هذا الرابط إلى المضيف ليرد.',
  },
};
