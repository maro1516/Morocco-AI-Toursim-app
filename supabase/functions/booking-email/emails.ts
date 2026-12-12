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
