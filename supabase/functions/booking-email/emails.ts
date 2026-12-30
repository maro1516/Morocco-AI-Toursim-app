// MSJ-110: the booking e-mails, as pure functions (no Deno, no network) so they are unit-tested with Vitest.
// Plain text only. The traveller's private link appears in the first e-mail only: the server never stores the
// token, so later e-mails point back to that first e-mail and to My Bookings on the same device.

export type EmailLang = 'en' | 'fr' | 'ar';
export type TravellerEvent = 'requested' | 'approved' | 'time_proposed' | 'declined' | 'confirmed';

export interface BookingRow {
  ref: string; status: string; kind: string; items: unknown; start_date: string; end_date: string | null;
  guests: number; full_name: string; email: string; lang: string; host_note: string | null;
  meeting_point: string | null; proposed_start: string | null; proposed_end: string | null;
}

export interface Email { to: string; subject: string; text: string }

/** MSJ-513: a confirmed request read for the day-before reminder (the host's WhatsApp is set when they accept). */
export interface ReminderRow extends BookingRow { host_whatsapp?: string | null }

export const TRAVELLER_EVENTS: TravellerEvent[] = ['approved', 'time_proposed', 'declined', 'confirmed'];

export const langOf = (l: string | null | undefined): EmailLang => (l === 'fr' || l === 'ar' ? l : 'en');
const firstName = (full: string) => full.trim().split(/\s+/)[0] || full.trim();

/** Names of the requested items, read defensively (items is free-form jsonb). */
export function itemNames(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((it) => (it && typeof it === 'object' ? ((it as Record<string, unknown>).name ?? (it as Record<string, unknown>).title) : it))
    .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
    .map((n) => n.trim().slice(0, 120))
    .slice(0, 10);
}

const dates = (start: string, end: string | null) => (end && end !== start ? `${start} → ${end}` : start);

interface Copy {
  hello: (n: string) => string; ref: string; what: string; when: string; guests: string; noCharge: string; sign: string;
  subject: Record<TravellerEvent, (ref: string) => string>;
  lead: Record<TravellerEvent, string>;
  link: string; laterLink: string; hostNote: string; meeting: string; proposed: string;
}

const COPY: Record<EmailLang, Copy> = {
  en: {
    hello: (n) => `Hello ${n},`, ref: 'Reference', what: 'Request', when: 'Dates', guests: 'Guests',
    noCharge: 'Nothing has been charged. You pay the host on site, only after the booking is confirmed.',
    sign: 'Morocco AI Tour',
    subject: {
      requested: (r) => `We received your request ${r}`,
      approved: (r) => `Good news: the host can welcome you (${r})`,
      time_proposed: (r) => `The host proposes other dates (${r})`,
      declined: (r) => `The host can't take your request (${r})`,
      confirmed: (r) => `Your booking is confirmed (${r})`,
    },
    lead: {
      requested: 'Your request reached us. The host checks availability, and you get an e-mail as soon as they answer.',
      approved: 'The host is available. Open your private link to confirm the booking.',
      time_proposed: 'The host is not free on your dates and proposes the dates below. Open your private link to accept or decline them.',
      declined: 'The host is not available for this request. You can send a new request with other dates or another place.',
      confirmed: 'Your booking is confirmed. Keep this e-mail for the trip.',
    },
    link: 'Your private link to follow this request from any device (keep it, it is not stored on our side):',
    laterLink: 'Open the private link from our first e-mail, or My Bookings on the device you used, to see the details.',
    hostNote: 'Note from the host', meeting: 'Meeting point', proposed: 'Proposed dates',
  },
  fr: {
    hello: (n) => `Bonjour ${n},`, ref: 'Référence', what: 'Demande', when: 'Dates', guests: 'Voyageurs',
    noCharge: "Rien n'a été débité. Vous payez l'hôte sur place, seulement après la confirmation.",
    sign: 'Morocco AI Tour',
    subject: {
      requested: (r) => `Nous avons bien reçu votre demande ${r}`,
      approved: (r) => `Bonne nouvelle : l'hôte peut vous accueillir (${r})`,
      time_proposed: (r) => `L'hôte propose d'autres dates (${r})`,
      declined: (r) => `L'hôte ne peut pas accepter votre demande (${r})`,
      confirmed: (r) => `Votre réservation est confirmée (${r})`,
    },
    lead: {
      requested: "Votre demande nous est parvenue. L'hôte vérifie ses disponibilités et vous recevez un e-mail dès sa réponse.",
      approved: "L'hôte est disponible. Ouvrez votre lien privé pour confirmer la réservation.",
      time_proposed: "L'hôte n'est pas libre à vos dates et propose les dates ci-dessous. Ouvrez votre lien privé pour les accepter ou les refuser.",
      declined: "L'hôte n'est pas disponible pour cette demande. Vous pouvez envoyer une nouvelle demande avec d'autres dates ou un autre lieu.",
      confirmed: 'Votre réservation est confirmée. Gardez cet e-mail pour le voyage.',
    },
    link: "Votre lien privé pour suivre cette demande depuis n'importe quel appareil (gardez-le, nous ne le conservons pas) :",
    laterLink: "Ouvrez le lien privé de notre premier e-mail, ou Mes réservations sur l'appareil utilisé, pour voir le détail.",
    hostNote: "Message de l'hôte", meeting: 'Point de rendez-vous', proposed: 'Dates proposées',
  },
  ar: {
    hello: (n) => `مرحباً ${n}،`, ref: 'المرجع', what: 'الطلب', when: 'التواريخ', guests: 'عدد المسافرين',
    noCharge: 'لم يتم خصم أي مبلغ. تدفع للمضيف في عين المكان، وبعد تأكيد الحجز فقط.',
    sign: 'Morocco AI Tour',
    subject: {
      requested: (r) => `توصلنا بطلبك ${r}`,
      approved: (r) => `خبر سار: المضيف يستطيع استقبالك (${r})`,
      time_proposed: (r) => `المضيف يقترح تواريخ أخرى (${r})`,
      declined: (r) => `المضيف لا يستطيع قبول طلبك (${r})`,
      confirmed: (r) => `تم تأكيد حجزك (${r})`,
    },
    lead: {
      requested: 'وصلنا طلبك. يتحقق المضيف من التوفر، وستتوصل برسالة فور رده.',
      approved: 'المضيف متاح. افتح رابطك الخاص لتأكيد الحجز.',
      time_proposed: 'المضيف غير متاح في تواريخك ويقترح التواريخ أدناه. افتح رابطك الخاص لقبولها أو رفضها.',
      declined: 'المضيف غير متاح لهذا الطلب. يمكنك إرسال طلب جديد بتواريخ أو مكان آخر.',
      confirmed: 'تم تأكيد حجزك. احتفظ بهذه الرسالة للرحلة.',
    },
    link: 'رابطك الخاص لمتابعة هذا الطلب من أي جهاز (احتفظ به، فنحن لا نحتفظ به):',
    laterLink: 'افتح الرابط الخاص من رسالتنا الأولى، أو صفحة حجوزاتي على نفس الجهاز، لرؤية التفاصيل.',
    hostNote: 'ملاحظة المضيف', meeting: 'نقطة اللقاء', proposed: 'التواريخ المقترحة',
  },
};

/** The e-mail to the traveller for one event. `privateLink` is only known (and only passed) for 'requested'. */
export function travellerEmail(row: BookingRow, event: TravellerEvent, privateLink?: string): Email {
  const c = COPY[langOf(row.lang)];
  const names = itemNames(row.items);
  const lines = [c.hello(firstName(row.full_name)), '', c.lead[event], ''];
  lines.push(`${c.ref}: ${row.ref}`);
  if (names.length) lines.push(`${c.what}: ${names.join(', ')}`);
  lines.push(`${c.when}: ${dates(row.start_date, row.end_date)}`, `${c.guests}: ${row.guests}`);
  if (event === 'time_proposed' && row.proposed_start) lines.push(`${c.proposed}: ${dates(row.proposed_start, row.proposed_end)}`);
  if (event === 'confirmed' && row.meeting_point) lines.push(`${c.meeting}: ${row.meeting_point}`);
  if (row.host_note && event !== 'requested') lines.push(`${c.hostNote}: ${row.host_note}`);
  lines.push('');
  if (event === 'requested' && privateLink) lines.push(c.link, privateLink);
  else if (event !== 'requested') lines.push(c.laterLink);
  if (event !== 'declined') lines.push('', c.noCharge);
  lines.push('', c.sign);
  return { to: row.email, subject: c.subject[event](row.ref), text: lines.join('\n') };
}

// ---------- MSJ-513: day-before reminder (Viator benchmark) ----------

export const REMINDER_TZ = 'Africa/Casablanca';
/** Local hour from which the reminder may go out, so nobody gets it at midnight. */
export const REMINDER_FROM_HOUR = 8;

/** Date (YYYY-MM-DD) and hour at `now` in the given time zone. */
export function localDateHour(now: Date, timeZone = REMINDER_TZ): { date: string; hour: number } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
}

/** ISO date plus n days (calendar arithmetic, no time zone involved). */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The date whose trips get their reminder today (tomorrow, in Morocco). */
export const reminderStartDate = (now: Date) => addDays(localDateHour(now).date, 1);

/** True when this request gets its reminder now: confirmed, starts tomorrow (Morocco time), and it is 8:00 or later. */
export function reminderDue(row: Pick<BookingRow, 'status' | 'start_date'>, now: Date): boolean {
  if (row.status !== 'confirmed') return false;
  const { hour } = localDateHour(now);
  return row.start_date === reminderStartDate(now) && hour >= REMINDER_FROM_HOUR;
}

/** wa.me link from a stored number (digits only), or null when the number is not usable. */
export function whatsappLink(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 ? `https://wa.me/${digits}` : null;
}

const REMINDER_COPY: Record<EmailLang, { subject: (r: string) => string; lead: string; whatsapp: string; noMeeting: string; pass: string }> = {
  en: {
    subject: (r) => `Your trip starts tomorrow (${r})`,
    lead: 'A reminder for tomorrow. Here is what you need on the day.',
    whatsapp: 'Message your host on WhatsApp',
    noMeeting: 'The host has not given a meeting point: message them before you leave.',
    pass: 'Your Digital Trip Pass is in My Bookings, through the private link from our first e-mail.',
  },
  fr: {
    subject: (r) => `Votre voyage commence demain (${r})`,
    lead: 'Un rappel pour demain. Voici ce dont vous avez besoin le jour même.',
    whatsapp: 'Écrire à votre hôte sur WhatsApp',
    noMeeting: "L'hôte n'a pas donné de point de rendez-vous : écrivez-lui avant de partir.",
    pass: 'Votre billet de voyage est dans Mes réservations, par le lien privé de notre premier e-mail.',
  },
  ar: {
    subject: (r) => `رحلتك تبدأ غداً (${r})`,
    lead: 'تذكير بموعد الغد. إليك ما تحتاجه في ذلك اليوم.',
    whatsapp: 'راسل مضيفك على واتساب',
    noMeeting: 'لم يحدد المضيف نقطة اللقاء: راسله قبل أن تنطلق.',
    pass: 'بطاقة رحلتك في صفحة حجوزاتي، عبر الرابط الخاص من رسالتنا الأولى.',
  },
};

/** The day-before reminder: dates, meeting point and the host's WhatsApp, in the request's language. No private link. */
export function reminderEmail(row: ReminderRow): Email {
  const lang = langOf(row.lang);
  const c = COPY[lang];
  const r = REMINDER_COPY[lang];
  const names = itemNames(row.items);
  const lines = [c.hello(firstName(row.full_name)), '', r.lead, '', `${c.ref}: ${row.ref}`];
  if (names.length) lines.push(`${c.what}: ${names.join(', ')}`);
  lines.push(`${c.when}: ${dates(row.start_date, row.end_date)}`, `${c.guests}: ${row.guests}`);
  lines.push(row.meeting_point ? `${c.meeting}: ${row.meeting_point}` : r.noMeeting);
  const wa = whatsappLink(row.host_whatsapp);
  if (wa) lines.push(`${r.whatsapp}: ${wa}`);
  if (row.host_note) lines.push(`${c.hostNote}: ${row.host_note}`);
  lines.push('', r.pass, '', c.noCharge, '', c.sign);
  return { to: row.email, subject: r.subject(row.ref), text: lines.join('\n') };
}

/** The e-mail to the founders when a new request arrives. No traveller phone or e-mail in it: the console has them. */
export function adminNewRequestEmail(row: BookingRow, to: string, consoleUrl: string): Email {
  const names = itemNames(row.items);
  const text = [
    `New ${row.kind} request ${row.ref}.`,
    '',
    `Items: ${names.length ? names.join(', ') : '(see console)'}`,
    `Dates: ${dates(row.start_date, row.end_date)}`,
    `Guests: ${row.guests}`,
    `Language: ${langOf(row.lang)}`,
    '',
    `Answer it or send the host link from the console: ${consoleUrl}`,
  ].join('\n');
  return { to, subject: `New booking request ${row.ref}`, text };
}

/** Constant-time comparison of two hex strings (token hash check). */
export function sameHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
