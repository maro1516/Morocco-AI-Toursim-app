import { Lang } from './experienceTaxonomy';
// MSJ-444: the request drawer also speaks Spanish (other copy still uses Lang, which has no es yet).
export type RequestLang = Lang | 'es';
/** Copy for components that still have no Spanish text: Spanish shows the English copy. */
export const copyLang = (l: RequestLang): Lang => (l === 'es' ? 'en' : l);
import { readTripDraft } from './tripDraft';
import { SUPPORT_EMAIL } from './support';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { isCancellationPolicy, type CancellationPolicy } from './offerTerms';

// Zero-payment booking request (MSJ-419). No account, password or card is ever collected.
// 'chauffeur': a car with driver offer (item id chauffeur-<listing id>), linked to the driver server-side.
export type BookingRequestKind = 'experience' | 'riad' | 'trip' | 'chauffeur';

/** `cancellation` (MSJ-511): the partner's terms as the traveller saw them when sending (null = confirmed by the partner). */
export type RequestItem = { id: string; name: string; type: string; city?: string; cancellation?: CancellationPolicy | null };

export interface BookingRequestSource {
  kind: BookingRequestKind;
  id?: string;
  name?: string;
  city?: string;
  price?: number;
  /** MSJ-297: true only when a partner confirmed the price (services/pricing.ts). */
  priceVerified?: boolean;
  /** MSJ-511: a partner offer's cancellation terms (null = not set, the partner confirms them). Absent for guide places. */
  cancellation?: CancellationPolicy | null;
}

export interface BookingRequestForm {
  startDate: string;
  endDate: string;
  guests: number;
  notes: string;
  fullName: string;
  email: string;
  phone: string;
}

export type RequestErrorKey = 'required' | 'email' | 'phone' | 'dates' | 'guests';
export type RequestErrors = Partial<Record<keyof BookingRequestForm, RequestErrorKey>>;

/** 'pending' = saved on this device and sent by email (no server table); the others come from the server (MSJ-411). */
export type BookingStatus = 'pending' | 'requested' | 'approved' | 'time_proposed' | 'confirmed' | 'declined' | 'cancelled';

export interface BookingRequestRecord {
  id: string;
  createdAt: string;
  status: BookingStatus;
  /** MSJ-411: private token for /my-bookings?token=… (server requests only; only its hash is stored server-side). */
  token?: string;
  hostNote?: string;
  proposedStart?: string;
  proposedEnd?: string;
  /** MSJ-412: Trip Pass and rating data from the server. */
  meetingPoint?: string;
  hostWhatsapp?: string;
  confirmedAt?: string;
  rated?: boolean;
  lang: RequestLang;
  source: BookingRequestSource;
  items: RequestItem[];
  form: BookingRequestForm;
}

export const OPEN_BOOKING_REQUEST_EVENT = 'mat_open_booking_request';
export const BOOKING_REQUESTS_KEY = 'mat_booking_requests';
export const LANG_KEY = 'mat_lang';
export const LANGS: { id: RequestLang; label: string }[] = [
  { id: 'en', label: 'EN' },
  { id: 'fr', label: 'FR' },
  { id: 'es', label: 'ES' },
  { id: 'ar', label: 'AR' },
];

export const emptyForm = (): BookingRequestForm => ({
  startDate: '', endDate: '', guests: 2, notes: '', fullName: '', email: '', phone: '',
});

export const getStoredLang = (): RequestLang => {
  try {
    const v = typeof window !== 'undefined' ? window.localStorage.getItem(LANG_KEY) : null;
    return v === 'fr' || v === 'es' || v === 'ar' ? v : 'en';
  } catch {
    return 'en';
  }
};

export const setStoredLang = (lang: RequestLang): void => {
  try { window.localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
};

export const openBookingRequest = (source: BookingRequestSource): void => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_BOOKING_REQUEST_EVENT, { detail: source }));
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const validateRequest = (f: BookingRequestForm): RequestErrors => {
  const e: RequestErrors = {};
  if (!f.startDate) e.startDate = 'required';
  else if (!ISO_DATE.test(f.startDate)) e.startDate = 'dates';
  if (f.endDate && (!ISO_DATE.test(f.endDate) || f.endDate < f.startDate)) e.endDate = 'dates';
  if (!Number.isInteger(f.guests) || f.guests < 1 || f.guests > 20) e.guests = 'guests';
  if (!f.fullName.trim()) e.fullName = 'required';
  if (!f.email.trim()) e.email = 'required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'email';
  const digits = f.phone.replace(/\D/g, '');
  if (!f.phone.trim()) e.phone = 'required';
  else if (digits.length < 7 || digits.length > 15) e.phone = 'phone';
  return e;
};

export const readBookingRequests = (): BookingRequestRecord[] => {
  try {
    const raw = window.localStorage.getItem(BOOKING_REQUESTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const newRequestId = (): string =>
  'REQ-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();

// Builds the items list: one item for an experience or riad, the whole saved draft for a trip.
export const requestItems = (source: BookingRequestSource): BookingRequestRecord['items'] => {
  if (source.kind === 'trip') {
    return readTripDraft().items.map(i => ({ id: i.id, name: i.name, type: i.type, city: i.city }));
  }
  const item: RequestItem = { id: source.id ?? 'unknown', name: source.name ?? 'Request', type: source.kind, city: source.city };
  if (source.cancellation !== undefined) item.cancellation = isCancellationPolicy(source.cancellation) ? source.cancellation : null;
  return [item];
};

/** MSJ-511: the cancellation terms kept on a request, if one of its items is a partner offer that has them. */
export const requestCancellation = (items: RequestItem[]): { known: boolean; policy: CancellationPolicy | null } => {
  const it = items.find((i) => i && typeof i === 'object' && 'cancellation' in i);
  if (!it) return { known: false, policy: null };
  return { known: true, policy: isCancellationPolicy(it.cancellation) ? it.cancellation : null };
};

export const submitBookingRequest = (
  source: BookingRequestSource,
  form: BookingRequestForm,
  lang: RequestLang,
): BookingRequestRecord => {
  const errors = validateRequest(form);
  if (Object.keys(errors).length > 0) throw new Error('Invalid booking request');
  const record: BookingRequestRecord = {
    id: newRequestId(),
    createdAt: new Date().toISOString(),
    status: 'pending',
    lang,
    source,
    items: requestItems(source),
    form: { ...form, fullName: form.fullName.trim(), email: form.email.trim(), phone: form.phone.trim(), notes: form.notes.trim() },
  };
  window.localStorage.setItem(BOOKING_REQUESTS_KEY, JSON.stringify([record, ...readBookingRequests()]));
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('mat_booking_requests_changed'));
  return record;
};

// MSJ-411: send the request to the server (anonymous RPC). If the table is not live yet (migration 053 not applied),
// fall back to the e-mail hand-off above and say so; any other failure is shown to the traveller, nothing is stored.
export type SendChannel = 'server' | 'email';

const isMissingFunction = (err: { code?: string; message?: string } | null) =>
  !!err && (err.code === 'PGRST202' || err.code === '42883' || /could not find the function|does not exist/i.test(err.message ?? ''));

/** Replace the whole saved list (used after a server refresh, keeps the server order). */
export const writeBookingRecords = (records: BookingRequestRecord[]): void => {
  window.localStorage.setItem(BOOKING_REQUESTS_KEY, JSON.stringify(records));
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('mat_booking_requests_changed'));
};

export const saveBookingRecord = (record: BookingRequestRecord): void => {
  const others = readBookingRequests().filter((r) => r.id !== record.id);
  window.localStorage.setItem(BOOKING_REQUESTS_KEY, JSON.stringify([record, ...others]));
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('mat_booking_requests_changed'));
};

// MSJ-110: ask the server to e-mail the traveller their reference and private link. The link is already on screen,
// so this never blocks or fails the request: if the e-mail cannot go (no provider yet), the screen is unchanged.
export const requestConfirmationEmail = (ref: string, token: string): void => {
  if (!isSupabaseConfigured) return;
  try {
    void Promise.resolve(supabase.functions.invoke('booking-email', { body: { ref, token } })).catch(() => undefined);
  } catch { /* no functions client: nothing to send */ }
};

export async function sendBookingRequest(
  source: BookingRequestSource, form: BookingRequestForm, lang: RequestLang,
): Promise<{ record: BookingRequestRecord; channel: SendChannel }> {
  const errors = validateRequest(form);
  if (Object.keys(errors).length > 0) throw new Error('Invalid booking request');
  const items = requestItems(source);
  const clean = { ...form, fullName: form.fullName.trim(), email: form.email.trim(), phone: form.phone.trim(), notes: form.notes.trim() };
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('submit_booking_request', {
      _kind: source.kind, _items: items, _start_date: clean.startDate, _end_date: clean.endDate || null, _guests: clean.guests,
      _notes: clean.notes, _full_name: clean.fullName, _email: clean.email, _phone: clean.phone, _lang: lang,
    });
    if (!error) {
      const row = (Array.isArray(data) ? data[0] : data) as { ref: string; token: string } | null;
      if (!row?.ref || !row?.token) throw new Error('no reference returned');
      const record: BookingRequestRecord = {
        id: row.ref, token: row.token, createdAt: new Date().toISOString(), status: 'requested', lang, source, items, form: clean,
      };
      saveBookingRecord(record);
      requestConfirmationEmail(row.ref, row.token);
      return { record, channel: 'server' };
    }
    if (!isMissingFunction(error)) throw new Error(error.message);
  }
  return { record: submitBookingRequest(source, form, lang), channel: 'email' };
}

export interface RequestCopy {
  title: string; for: string; startDate: string; endDate: string; guests: string; notes: string;
  notesHint: string; fullName: string; email: string; phone: string; phoneHint: string;
  reassurance: string; fulfilment: string; submit: string; successTitle: string; successBody: string; reference: string;
  close: string; language: string; requestSpot: string; checkAvailability: string; requestFullTrip: string; requestDriver: string;
  errors: Record<RequestErrorKey, string>;
  sending: string; successServer: string; privateLink: string; copyLink: string; copied: string; openMyBookings: string; failed: string;
}

export const REQUEST_COPY: Record<RequestLang, RequestCopy> = {
  en: {
    title: 'Request Reservation', for: 'Request for', startDate: 'Preferred start date', endDate: 'Preferred end date (optional)',
    guests: 'Guests', notes: 'Notes (optional)', notesHint: 'Dietary needs, arrival time, special occasions...',
    fullName: 'Full name', email: 'Email', phone: 'WhatsApp / phone', phoneHint: 'With country code, e.g. +212 6...',
    reassurance: 'No payment due now. You pay on site, and only after the host confirms.',
    fulfilment: 'Morocco AI Tour passes your request to the host, who provides the stay or activity. The host confirms the final price and their cancellation terms before you commit.',
    submit: 'Send request', successTitle: 'Request sent', successBody: 'Your email app opened with this request: send it so our team can check with the host. They reply by email or WhatsApp. Nothing has been charged.',
    reference: 'Your reference', close: 'Close', language: 'Language',
    requestSpot: 'Request Spot', checkAvailability: 'Check Availability', requestFullTrip: 'Request Full Trip', requestDriver: 'Request this driver',
    sending: 'Sending…', successServer: 'Status: Requested. The host checks availability, and the answer appears in My Bookings. Nothing has been charged.',
    privateLink: 'Your private link. Keep it to follow this request from any device:', copyLink: 'Copy link', copied: 'Link copied',
    openMyBookings: 'Open My Bookings', failed: 'Your request was not sent: {msg}. Nothing was charged. Please try again.',
    errors: { required: 'This field is required.', email: 'Enter a valid email address.', phone: 'Enter a valid phone number (7-15 digits).', dates: 'Check the dates: the end cannot be before the start.', guests: 'Choose between 1 and 20 guests.' },
  },
  fr: {
    title: 'Demande de r\u00e9servation', for: 'Demande pour', startDate: 'Date de d\u00e9but souhait\u00e9e', endDate: 'Date de fin souhait\u00e9e (facultatif)',
    guests: 'Voyageurs', notes: 'Notes (facultatif)', notesHint: 'R\u00e9gime alimentaire, heure d\u2019arriv\u00e9e, occasion sp\u00e9ciale...',
    fullName: 'Nom complet', email: 'E-mail', phone: 'WhatsApp / t\u00e9l\u00e9phone', phoneHint: 'Avec l\u2019indicatif, ex. +212 6...',
    reassurance: 'Aucun paiement maintenant. Vous payez sur place, et seulement apr\u00e8s la confirmation de l\u2019h\u00f4te.',
    fulfilment: 'Morocco AI Tour transmet votre demande \u00e0 l\u2019h\u00f4te, qui fournit le s\u00e9jour ou l\u2019activit\u00e9. L\u2019h\u00f4te confirme le prix final et ses conditions d\u2019annulation avant que vous ne vous engagiez.',
    submit: 'Envoyer la demande', successTitle: 'Demande envoy\u00e9e', successBody: 'Votre messagerie s\u2019est ouverte avec cette demande : envoyez-la pour que notre \u00e9quipe v\u00e9rifie avec l\u2019h\u00f4te. R\u00e9ponse par e-mail ou WhatsApp. Rien n\u2019a \u00e9t\u00e9 d\u00e9bit\u00e9.',
    reference: 'Votre r\u00e9f\u00e9rence', close: 'Fermer', language: 'Langue',
    requestSpot: 'Demander une place', checkAvailability: 'V\u00e9rifier la disponibilit\u00e9', requestFullTrip: 'Demander tout le voyage', requestDriver: 'Demander ce chauffeur',
    sending: 'Envoi…', successServer: 'Statut : demandée. L\u2019hôte vérifie la disponibilité, et la réponse apparaît dans Mes réservations. Rien n\u2019a été débité.',
    privateLink: 'Votre lien privé. Gardez-le pour suivre cette demande depuis n\u2019importe quel appareil :', copyLink: 'Copier le lien', copied: 'Lien copié',
    openMyBookings: 'Ouvrir Mes réservations', failed: 'Votre demande n\u2019a pas été envoyée : {msg}. Rien n\u2019a été débité. Réessayez.',
    errors: { required: 'Ce champ est obligatoire.', email: 'Saisissez une adresse e-mail valide.', phone: 'Saisissez un num\u00e9ro valide (7 \u00e0 15 chiffres).', dates: 'V\u00e9rifiez les dates : la fin ne peut pas pr\u00e9c\u00e9der le d\u00e9but.', guests: 'Choisissez entre 1 et 20 voyageurs.' },
  },
  es: {
    title: 'Solicitar reserva', for: 'Solicitud para', startDate: 'Fecha de inicio preferida', endDate: 'Fecha de fin preferida (opcional)',
    guests: 'Viajeros', notes: 'Notas (opcional)', notesHint: 'Necesidades alimentarias, hora de llegada, ocasiones especiales...',
    fullName: 'Nombre completo', email: 'Correo electrónico', phone: 'WhatsApp / teléfono', phoneHint: 'Con prefijo de país, p. ej. +212 6...',
    reassurance: 'Ningún pago ahora. Pagas en el lugar, y solo después de que el anfitrión confirme.',
    fulfilment: 'Morocco AI Tour envía tu solicitud al anfitrión, que ofrece la estancia o la actividad. El anfitrión confirma el precio final y sus condiciones de cancelación antes de que te comprometas.',
    submit: 'Enviar solicitud', successTitle: 'Solicitud enviada', successBody: 'Tu aplicación de correo se ha abierto con esta solicitud: envíala para que nuestro equipo consulte con el anfitrión. Responden por correo o WhatsApp. No se ha cobrado nada.',
    reference: 'Tu referencia', close: 'Cerrar', language: 'Idioma',
    requestSpot: 'Solicitar plaza', checkAvailability: 'Consultar disponibilidad', requestFullTrip: 'Solicitar el viaje completo', requestDriver: 'Solicitar este chófer',
    sending: 'Enviando…', successServer: 'Estado: solicitada. El anfitrión comprueba la disponibilidad y la respuesta aparece en Mis reservas. No se ha cobrado nada.',
    privateLink: 'Tu enlace privado. Guárdalo para seguir esta solicitud desde cualquier dispositivo:', copyLink: 'Copiar enlace', copied: 'Enlace copiado',
    openMyBookings: 'Abrir Mis reservas', failed: 'Tu solicitud no se ha enviado: {msg}. No se ha cobrado nada. Inténtalo de nuevo.',
    errors: { required: 'Este campo es obligatorio.', email: 'Introduce una dirección de correo válida.', phone: 'Introduce un número de teléfono válido (de 7 a 15 cifras).', dates: 'Revisa las fechas: el fin no puede ser anterior al inicio.', guests: 'Elige entre 1 y 20 viajeros.' },
  },
  ar: {
    title: '\u0637\u0644\u0628 \u062d\u062c\u0632', for: '\u0637\u0644\u0628 \u0644\u0640', startDate: '\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0628\u062f\u0627\u064a\u0629 \u0627\u0644\u0645\u0641\u0636\u0644', endDate: '\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0646\u0647\u0627\u064a\u0629 \u0627\u0644\u0645\u0641\u0636\u0644 (\u0627\u062e\u062a\u064a\u0627\u0631\u064a)',
    guests: '\u0639\u062f\u062f \u0627\u0644\u0636\u064a\u0648\u0641', notes: '\u0645\u0644\u0627\u062d\u0638\u0627\u062a (\u0627\u062e\u062a\u064a\u0627\u0631\u064a)', notesHint: '\u0646\u0638\u0627\u0645 \u063a\u0630\u0627\u0626\u064a\u060c \u0648\u0642\u062a \u0627\u0644\u0648\u0635\u0648\u0644\u060c \u0645\u0646\u0627\u0633\u0628\u0629 \u062e\u0627\u0635\u0629...',
    fullName: '\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644', email: '\u0627\u0644\u0628\u0631\u064a\u062f \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a', phone: '\u0648\u0627\u062a\u0633\u0627\u0628 / \u0647\u0627\u062a\u0641', phoneHint: '\u0645\u0639 \u0645\u0641\u062a\u0627\u062d \u0627\u0644\u0628\u0644\u062f\u060c \u0645\u062b\u0644 +212 6...',
    reassurance: '\u0644\u0627 \u064a\u0644\u0632\u0645 \u0623\u064a \u062f\u0641\u0639 \u0627\u0644\u0622\u0646. \u062a\u062f\u0641\u0639 \u0641\u064a \u0627\u0644\u0645\u0643\u0627\u0646\u060c \u0648\u0628\u0639\u062f \u062a\u0623\u0643\u064a\u062f \u0627\u0644\u0645\u0636\u064a\u0641 \u0641\u0642\u0637.',
    fulfilment: 'تنقل جول طلبك إلى المضيف الذي يقدم الإقامة أو النشاط. يؤكد المضيف السعر النهائي وشروط الإلغاء قبل أن تلتزم.',
    submit: '\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628', successTitle: '\u062a\u0645 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628', successBody: 'فُتح بريدك الإلكتروني مع هذا الطلب: أرسله ليتحقق فريقنا مع المضيف. الرد عبر البريد أو واتساب. لم يتم خصم أي مبلغ.',
    reference: '\u0645\u0631\u062c\u0639\u0643', close: '\u0625\u063a\u0644\u0627\u0642', language: '\u0627\u0644\u0644\u063a\u0629',
    requestSpot: '\u0627\u0637\u0644\u0628 \u0645\u0643\u0627\u0646\u0627', checkAvailability: '\u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u062a\u0648\u0641\u0631', requestFullTrip: '\u0627\u0637\u0644\u0628 \u0627\u0644\u0631\u062d\u0644\u0629 \u0643\u0627\u0645\u0644\u0629', requestDriver: 'اطلب هذا السائق',
    sending: 'جارٍ الإرسال…', successServer: 'الحالة: مطلوب. يتحقق المضيف من التوفر، ويظهر الرد في حجوزاتي. لم يتم خصم أي مبلغ.',
    privateLink: 'رابطك الخاص. احتفظ به لمتابعة هذا الطلب من أي جهاز:', copyLink: 'انسخ الرابط', copied: 'نُسخ الرابط',
    openMyBookings: 'افتح حجوزاتي', failed: 'لم يُرسل طلبك: {msg}. لم يُخصم أي مبلغ. حاول مرة أخرى.',
    errors: { required: '\u0647\u0630\u0627 \u0627\u0644\u062d\u0642\u0644 \u0645\u0637\u0644\u0648\u0628.', email: '\u0623\u062f\u062e\u0644 \u0628\u0631\u064a\u062f\u0627 \u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a\u0627 \u0635\u062d\u064a\u062d\u0627.', phone: '\u0623\u062f\u062e\u0644 \u0631\u0642\u0645 \u0647\u0627\u062a\u0641 \u0635\u062d\u064a\u062d\u0627 (7 \u0625\u0644\u0649 15 \u0631\u0642\u0645\u0627).', dates: '\u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u062a\u0648\u0627\u0631\u064a\u062e: \u0644\u0627 \u064a\u0645\u0643\u0646 \u0623\u0646 \u062a\u0643\u0648\u0646 \u0627\u0644\u0646\u0647\u0627\u064a\u0629 \u0642\u0628\u0644 \u0627\u0644\u0628\u062f\u0627\u064a\u0629.', guests: '\u0627\u062e\u062a\u0631 \u0645\u0646 1 \u0625\u0644\u0649 20 \u0636\u064a\u0641\u0627.' },
  },
};

export const requestButtonLabel = (kind: BookingRequestKind, lang: RequestLang = getStoredLang()): string => {
  const c = REQUEST_COPY[lang];
  return kind === 'riad' ? c.checkAvailability : kind === 'trip' ? c.requestFullTrip : kind === 'chauffeur' ? c.requestDriver : c.requestSpot;
};

// The request reaches a person: the traveller's email app opens with it, addressed to our support team.
// (No anonymous request table is live in production yet, so nothing is stored server-side.)
export const bookingRequestMailto = (r: BookingRequestRecord): string => {
  const lines = [
    `Reference: ${r.id}`,
    `Request: ${r.items.map(i => i.city ? `${i.name} (${i.city})` : i.name).join(', ')}`,
    `Dates: ${r.form.startDate}${r.form.endDate ? ` to ${r.form.endDate}` : ''}`,
    `Guests: ${r.form.guests}`,
    `Name: ${r.form.fullName}`,
    `Email: ${r.form.email}`,
    `WhatsApp / phone: ${r.form.phone}`,
    r.form.notes ? `Notes: ${r.form.notes}` : '',
  ].filter(Boolean);
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Booking request ${r.id}`)}&body=${encodeURIComponent(lines.join('\n'))}`;
};
