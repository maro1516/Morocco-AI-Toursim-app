import type { BookingRequestKind, BookingRequestRecord, BookingStatus, RequestItem } from './bookingRequest';
import type { Lang } from './experienceTaxonomy';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { confirmedPrice } from './pricing';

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

// pending/requested -> waiting for the host; time_proposed -> host suggested other dates; approved -> waiting for the
// traveler; confirmed -> all done; declined/cancelled -> stopped after the request (shown with a status label).
export const stepsFor = (status: string): Step[] => {
  const states: StepState[] =
    status === 'confirmed' ? ['done', 'done', 'done']
    : status === 'approved' ? ['done', 'done', 'current']
    : status === 'declined' || status === 'cancelled' ? ['done', 'todo', 'todo']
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
  // MSJ-297: only a partner-confirmed price may become an estimate.
  const price = confirmedPrice(r.source);
  if (price === null) return null;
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

// MSJ-411: a request stored on the server has its own private token, which works on any device.
// Requests sent by e-mail only (server table not live) keep the device-bound link from MSJ-420.
export const buildMagicLink = (origin: string, id: string, serverToken?: string): string =>
  serverToken
    ? `${origin}/my-bookings?token=${encodeURIComponent(serverToken)}`
    : `${origin}/?view=my-bookings&ref=${encodeURIComponent(id)}&token=${ensureToken(id)}`;

export interface MyBookingsParams { open: boolean; ref?: string; token?: string; server?: boolean }

export const parseMyBookingsParams = (search: string, pathname = '/'): MyBookingsParams => {
  const p = new URLSearchParams(search);
  if (/^\/my-bookings\/?$/.test(pathname)) return { open: true, token: p.get('token') ?? undefined, server: true };
  if (p.get('view') !== 'my-bookings') return { open: false };
  return { open: true, ref: p.get('ref') ?? undefined, token: p.get('token') ?? undefined };
};

// ---- Server status (MSJ-411) ----
export interface ServerBookingRow {
  ref: string; token_hash: string; status: BookingStatus; kind: BookingRequestKind; items: RequestItem[];
  start_date: string; end_date: string | null; guests: number; host_note: string | null;
  proposed_start: string | null; proposed_end: string | null; created_at: string; updated_at: string;
  /** MSJ-412 (migration 054); absent while only 053 is live. */
  meeting_point?: string | null; host_whatsapp?: string | null; confirmed_at?: string | null; rated?: boolean;
}

export const sha256Hex = async (text: string): Promise<string> => {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
};

/** Merge server rows into local records; a row whose token is not on this device (opened from the private link) is added. */
export const mergeServerRows = (
  records: BookingRequestRecord[], rows: ServerBookingRow[], tokenByHash: Record<string, string>, lang: Lang,
): BookingRequestRecord[] => {
  const byRef = new Map(records.map(r => [r.id, r]));
  for (const row of rows) {
    const token = tokenByHash[row.token_hash];
    if (!token) continue;
    const update = {
      status: row.status, token,
      hostNote: row.host_note ?? undefined, proposedStart: row.proposed_start ?? undefined, proposedEnd: row.proposed_end ?? undefined,
      meetingPoint: row.meeting_point ?? undefined, hostWhatsapp: row.host_whatsapp ?? undefined,
      confirmedAt: row.confirmed_at ?? undefined, rated: row.rated ?? undefined,
    };
    // accept_time moves the trip to the proposed dates on the server: keep the local copy in step.
    const dates = { startDate: row.start_date, endDate: row.end_date ?? '' };
    const local = byRef.get(row.ref);
    if (local) { byRef.set(row.ref, { ...local, ...update, form: { ...local.form, ...dates } }); continue; }
    const first = row.items[0];
    byRef.set(row.ref, {
      id: row.ref, createdAt: row.created_at, lang, items: row.items, ...update,
      source: { kind: row.kind, id: first?.id ?? row.ref, name: first?.name ?? row.ref, city: first?.city },
      form: { startDate: row.start_date, endDate: row.end_date ?? '', guests: row.guests, fullName: '', email: '', phone: '', notes: '' },
    } as BookingRequestRecord);
  }
  return Array.from(byRef.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

/** Fetch the latest status of every server request this device knows (plus an optional token from the link).
 *  Returns null when the server cannot answer (not configured, or migration 053 not live): the caller keeps local data. */
export async function fetchServerStatuses(
  records: BookingRequestRecord[], extraToken: string | undefined, lang: Lang,
): Promise<{ records: BookingRequestRecord[]; linkFound: boolean } | null> {
  const tokens = Array.from(new Set([...records.map(r => r.token).filter((t): t is string => !!t), ...(extraToken ? [extraToken] : [])]));
  if (!isSupabaseConfigured || tokens.length === 0) return null;
  const { data, error } = await supabase.rpc('booking_requests_by_tokens', { _tokens: tokens.slice(0, 50) });
  if (error) return null;
  const tokenByHash: Record<string, string> = {};
  for (const t of tokens) tokenByHash[await sha256Hex(t)] = t;
  const rows = (data ?? []) as ServerBookingRow[];
  const linkFound = !!extraToken && rows.some(r => tokenByHash[r.token_hash] === extraToken);
  return { records: mergeServerRows(records, rows, tokenByHash, lang), linkFound };
}

export interface MyBookingsCopy {
  link: string; title: string; empty: string; reference: string; dates: string; guests: string; items: string;
  estimate: string; quoted: string; payOnSite: string; copyLink: string; copied: string; close: string;
  steps: Record<StepKey, string>; noticeOk: string; noticeBad: string; noticeOtherDevice: string;
  status: Record<BookingStatus, string>; hostNote: string; proposedDates: string; noticeOffline: string;
}

export const MY_BOOKINGS_COPY: Record<Lang, MyBookingsCopy> = {
  en: {
    link: 'My Bookings', title: 'My Bookings', empty: 'No requests yet. Send a booking request and it will appear here.',
    reference: 'Reference', dates: 'Dates', guests: 'Guests', items: 'Requested',
    estimate: 'Estimated on site', quoted: 'Price quoted by the host', payOnSite: 'Nothing was charged. You pay on site after the host confirms.',
    copyLink: 'Copy private link', copied: 'Link copied', close: 'Close',
    steps: { requested: 'Requested', approval: 'Host approval', confirmed: 'Confirmed' },
    status: { pending: 'Sent by e-mail', requested: 'Requested', approved: 'Approved by the host', time_proposed: 'The host proposed other dates', confirmed: 'Confirmed', declined: 'Declined by the host', cancelled: 'Cancelled' },
    hostNote: 'Message from the host', proposedDates: 'Proposed dates', noticeOffline: 'We could not load the latest status. Showing what this device saved.',
    noticeOk: 'Private link verified.', noticeBad: 'This link is not valid.',
    noticeOtherDevice: 'This request is stored on the device where it was sent. Open the link there.',
  },
  fr: {
    link: 'Mes réservations', title: 'Mes réservations', empty: 'Aucune demande pour le moment. Envoyez une demande et elle apparaîtra ici.',
    reference: 'Référence', dates: 'Dates', guests: 'Voyageurs', items: 'Demandé',
    estimate: 'Estimation sur place', quoted: 'Prix communiqué par l’hôte', payOnSite: 'Rien n’a été prélevé. Vous payez sur place après la confirmation de l’hôte.',
    copyLink: 'Copier le lien privé', copied: 'Lien copié', close: 'Fermer',
    steps: { requested: 'Demandée', approval: 'Accord de l’hôte', confirmed: 'Confirmée' },
    status: { pending: 'Envoyée par e-mail', requested: 'Demandée', approved: 'Acceptée par l’hôte', time_proposed: 'L’hôte propose d’autres dates', confirmed: 'Confirmée', declined: 'Refusée par l’hôte', cancelled: 'Annulée' },
    hostNote: 'Message de l’hôte', proposedDates: 'Dates proposées', noticeOffline: 'Impossible de charger le dernier statut. Affichage de ce que cet appareil a enregistré.',
    noticeOk: 'Lien privé vérifié.', noticeBad: 'Ce lien n’est pas valide.',
    noticeOtherDevice: 'Cette demande est enregistrée sur l’appareil d’envoi. Ouvrez le lien là-bas.',
  },
  ar: {
    link: 'حجوزاتي', title: 'حجوزاتي', empty: 'لا توجد طلبات بعد. أرسل طلبا وسيظهر هنا.',
    reference: 'المرجع', dates: 'التواريخ', guests: 'الضيوف', items: 'المطلوب',
    estimate: 'تقدير الدفع في المكان', quoted: 'المضيف سيحدد السعر', payOnSite: 'لم يتم خصم أي مبلغ. تدفع في المكان بعد تأكيد المضيف.',
    copyLink: 'انسخ الرابط الخاص', copied: 'تم نسخ الرابط', close: 'إغلاق',
    steps: { requested: 'تم الطلب', approval: 'موافقة المضيف', confirmed: 'تم التأكيد' },
    status: { pending: 'أُرسل بالبريد الإلكتروني', requested: 'تم الطلب', approved: 'وافق المضيف', time_proposed: 'اقترح المضيف تواريخ أخرى', confirmed: 'تم التأكيد', declined: 'رفض المضيف', cancelled: 'أُلغي' },
    hostNote: 'رسالة من المضيف', proposedDates: 'التواريخ المقترحة', noticeOffline: 'تعذر تحميل آخر حالة. نعرض ما حفظه هذا الجهاز.',
    noticeOk: 'تم التحقق من الرابط الخاص.', noticeBad: 'هذا الرابط غير صالح.',
    noticeOtherDevice: 'هذا الطلب محفوظ على الجهاز الذي أُرسل منه. افتح الرابط هناك.',
  },
};
