// MSJ-108: crypto payments through a hosted checkout (CoinGate), off by default.
// The browser never talks to CoinGate and holds no secret and never chooses an amount:
//   * the host (host link) or an admin sets the online price of an accepted request (host_quote_booking);
//   * the traveller presses "Pay in crypto" in My Bookings: the `crypto-pay` Edge Function opens a CoinGate order
//     for exactly that price (action 'checkout', with the private request token);
//   * travellers read the status of their own payments and prices with their request token.
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { featureOn } from '../config/features';
import type { Lang } from './experienceTaxonomy';

export const CRYPTO_FEATURE = 'crypto_payments';
export const CRYPTO_CURRENCIES = ['EUR', 'USD'] as const;
export type CryptoCurrency = (typeof CRYPTO_CURRENCIES)[number];

export type PaymentStatus =
  | 'created' | 'new' | 'pending' | 'confirming' | 'paid' | 'invalid' | 'expired' | 'canceled'
  | 'refunded' | 'partially_refunded' | 'failed';

export interface TravelerPayment {
  ref: string; status: PaymentStatus; amount: number; currency: string; payment_url: string | null; updated_at: string;
}

/** Screens show nothing unless the feature matrix switches crypto payments on for this environment. */
export const cryptoPaymentsOn = (): boolean => featureOn(CRYPTO_FEATURE);

/** Statuses where the traveller can still open the payment page. */
export const canPay = (p: Pick<TravelerPayment, 'status' | 'payment_url'>): boolean =>
  !!p.payment_url && ['created', 'new', 'pending'].includes(p.status);

/** The latest payment per booking reference (rows come newest first from the database). */
export const latestByRef = (rows: TravelerPayment[]): Record<string, TravelerPayment> => {
  const out: Record<string, TravelerPayment> = {};
  for (const r of rows) if (!out[r.ref]) out[r.ref] = r;
  return out;
};

export async function fetchPaymentsForTokens(tokens: string[]): Promise<TravelerPayment[]> {
  const list = tokens.filter((t) => /^[0-9a-f]{64}$/.test(t)).slice(0, 50);
  if (!cryptoPaymentsOn() || !isSupabaseConfigured || list.length === 0) return [];
  const { data, error } = await supabase.rpc('payments_by_tokens', { _tokens: list });
  if (error) throw new Error(error.message);
  return (data ?? []) as TravelerPayment[];
}

export interface CryptoQuote { ref: string; amount: number; currency: string }

export async function fetchQuotesForTokens(tokens: string[]): Promise<CryptoQuote[]> {
  const list = tokens.filter((t) => /^[0-9a-f]{64}$/.test(t)).slice(0, 50);
  if (!cryptoPaymentsOn() || !isSupabaseConfigured || list.length === 0) return [];
  const { data, error } = await supabase.rpc('crypto_quotes_by_tokens', { _tokens: list });
  if (error) throw new Error(error.message);
  return (data ?? []) as CryptoQuote[];
}

/** Payment statuses after which a new checkout makes sense (the last order went nowhere). */
const ENDED = ['expired', 'canceled', 'invalid', 'failed'];
/** The traveller can start a crypto checkout: a price is set and no payment is open or done. */
export const canStartCheckout = (quote: CryptoQuote | null | undefined, payment: TravelerPayment | null | undefined): boolean =>
  !!quote && quote.amount > 0 && (!payment || ENDED.includes(payment.status));

export type CheckoutError = 'no_price_yet' | 'already_paid' | 'request_not_accepted' | 'payment_in_progress' | 'disabled' | 'failed';
const KNOWN: Record<string, CheckoutError> = {
  no_price_yet: 'no_price_yet', already_paid: 'already_paid', request_not_accepted: 'request_not_accepted',
  payment_in_progress: 'payment_in_progress', crypto_payments_disabled: 'disabled',
};
/** Reads the server's error code from a functions.invoke error (a Response sits in `context`). */
export async function checkoutErrorOf(err: unknown): Promise<CheckoutError> {
  const ctx = (err as { context?: { json?: () => Promise<unknown> } } | null)?.context;
  try {
    const body = ctx?.json ? ((await ctx.json()) as { error?: string } | null) : null;
    return (body?.error && KNOWN[body.error]) || 'failed';
  } catch { return 'failed'; }
}

/** Traveller: open (or reuse) the hosted payment page for the price the host set. Only the token is sent. */
export async function startCryptoCheckout(token: string): Promise<{ ok: true; url: string } | { ok: false; error: CheckoutError }> {
  if (!cryptoPaymentsOn() || !isSupabaseConfigured) return { ok: false, error: 'disabled' };
  const { data, error } = await supabase.functions.invoke('crypto-pay', { body: { action: 'checkout', token } });
  if (error) return { ok: false, error: await checkoutErrorOf(error) };
  const url = (data as { payment_url?: unknown } | null)?.payment_url;
  return typeof url === 'string' && url.startsWith('https://') ? { ok: true, url } : { ok: false, error: 'failed' };
}

// ---- Host: online price of an accepted request ----
export interface HostQuote { amount: number | null; currency: string | null; locked: boolean }
const quoteCall = async (by: { token?: string; ref?: string }, args: Record<string, unknown>): Promise<HostQuote> => {
  if (!isSupabaseConfigured) throw new Error('booking service is not configured');
  const { data, error } = await supabase.rpc('host_quote_booking', {
    _token: by.token ?? null, _ref: by.token ? null : by.ref ?? null, _amount: null, _currency: null, _clear: false, ...args,
  });
  if (error) throw new Error(error.message);
  const row = ((data ?? []) as HostQuote[])[0];
  return { amount: row?.amount == null ? null : Number(row.amount), currency: row?.currency ?? null, locked: !!row?.locked };
};
export const loadHostQuote = (by: { token?: string; ref?: string }) => quoteCall(by, {});
export const saveHostQuote = (by: { token?: string; ref?: string }, amount: string, currency: string) =>
  quoteCall(by, { _amount: Number(amount.replace(',', '.')), _currency: currency });
export const clearHostQuote = (by: { token?: string; ref?: string }) => quoteCall(by, { _clear: true });
/** Client-side check of a price; the database checks again. */
export const validateQuote = (amount: string, currency: string): 'amount' | 'currency' | null => {
  const n = Number(amount.replace(',', '.'));
  if (!amount.trim() || !Number.isFinite(n) || n <= 0 || n > 100_000 || Math.abs(Math.round(n * 100) - n * 100) > 1e-6) return 'amount';
  if (!(CRYPTO_CURRENCIES as readonly string[]).includes(currency)) return 'currency';
  return null;
};

/** Client-side check before asking the server; the Edge Function and the database check again. */
export const validatePaymentForm = (f: { ref: string; amount: string; currency: string }): 'ref' | 'amount' | 'currency' | null => {
  if (!/^MAT-[0-9A-F]{8}$/.test(f.ref.trim().toUpperCase())) return 'ref';
  const n = Number(f.amount.replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0 || n > 100_000 || Math.abs(Math.round(n * 100) - n * 100) > 1e-6) return 'amount';
  if (!(CRYPTO_CURRENCIES as readonly string[]).includes(f.currency)) return 'currency';
  return null;
};

/** Admin: create the hosted payment page for a request the host has accepted. */
export async function createCryptoPayment(f: { ref: string; amount: string; currency: string }): Promise<{ ref: string; payment_url: string; status: string }> {
  if (!cryptoPaymentsOn()) throw new Error('crypto payments are switched off');
  const { data, error } = await supabase.functions.invoke('crypto-pay', {
    body: { action: 'create', ref: f.ref.trim().toUpperCase(), amount: Number(f.amount.replace(',', '.')), currency: f.currency },
  });
  if (error) throw new Error(error.message);
  return data as { ref: string; payment_url: string; status: string };
}

export interface CryptoCopy {
  pay: string; status: Record<PaymentStatus, string>; amount: string;
  adminTitle: string; adminHint: string; ref: string; amountLabel: string; currency: string; create: string; working: string;
  created: string; copy: string; copied: string; errRef: string; errAmount: string; errCurrency: string; failed: string;
  payAmount: string; opening: string; orOnSite: string; checkoutErrors: Record<CheckoutError, string>;
  quoteTitle: string; quoteHint: string; saveQuote: string; savedQuote: string; clearQuote: string; quoteLocked: string; noQuote: string;
}

export const CRYPTO_COPY: Record<Lang, CryptoCopy> = {
  en: {
    pay: 'Pay in crypto',
    status: {
      created: 'Payment page ready', new: 'Payment page ready', pending: 'Waiting for your payment', confirming: 'Payment received, confirming on the network',
      paid: 'Paid', invalid: 'Payment not valid', expired: 'Payment page expired', canceled: 'Payment cancelled', refunded: 'Refunded',
      partially_refunded: 'Partly refunded', failed: 'Payment page could not be created',
    },
    amount: 'Amount',
    adminTitle: 'Crypto payment link', adminHint: 'For a request the host has accepted. Use the amount the host confirmed.',
    ref: 'Booking reference', amountLabel: 'Amount', currency: 'Currency', create: 'Create payment link', working: 'Creating…',
    created: 'Payment link created', copy: 'Copy link', copied: 'Copied', errRef: 'Enter a reference like MAT-1A2B3C4D.',
    errAmount: 'Enter an amount above 0, with at most 2 decimals.', errCurrency: 'Choose EUR or USD.', failed: 'The payment link could not be created',
    payAmount: 'Pay {amount} {currency} in crypto', opening: 'Opening the payment page…',
    orOnSite: 'You can also pay on site, as agreed with your host.',
    checkoutErrors: {
      no_price_yet: 'Your host has not set an online price yet.', already_paid: 'This booking is already paid.',
      request_not_accepted: 'This request is not accepted yet.', payment_in_progress: 'A payment is already being prepared. Try again in a minute.',
      disabled: 'Crypto payment is not available right now.', failed: 'The payment page could not be opened. Try again later.',
    },
    quoteTitle: 'Online price (crypto)', quoteHint: 'Optional. Travellers who pay in crypto pay this amount online; the others pay you on site.',
    saveQuote: 'Save price', savedQuote: 'Price saved', clearQuote: 'Remove price',
    quoteLocked: 'A payment is open or done for this booking, so the price can no longer change.', noQuote: 'No online price yet.',
  },
  fr: {
    pay: 'Payer en crypto',
    status: {
      created: 'Page de paiement prête', new: 'Page de paiement prête', pending: 'En attente de votre paiement', confirming: 'Paiement reçu, confirmation sur le réseau',
      paid: 'Payé', invalid: 'Paiement non valide', expired: 'Page de paiement expirée', canceled: 'Paiement annulé', refunded: 'Remboursé',
      partially_refunded: 'Remboursé en partie', failed: "La page de paiement n'a pas pu être créée",
    },
    amount: 'Montant',
    adminTitle: 'Lien de paiement crypto', adminHint: "Pour une demande acceptée par l'hôte. Saisissez le montant confirmé par l'hôte.",
    ref: 'Référence de réservation', amountLabel: 'Montant', currency: 'Devise', create: 'Créer le lien de paiement', working: 'Création…',
    created: 'Lien de paiement créé', copy: 'Copier le lien', copied: 'Copié', errRef: 'Saisissez une référence comme MAT-1A2B3C4D.',
    errAmount: 'Saisissez un montant supérieur à 0, avec 2 décimales au plus.', errCurrency: 'Choisissez EUR ou USD.', failed: "Le lien de paiement n'a pas pu être créé",
    payAmount: 'Payer {amount} {currency} en crypto', opening: 'Ouverture de la page de paiement…',
    orOnSite: 'Vous pouvez aussi payer sur place, comme convenu avec votre hôte.',
    checkoutErrors: {
      no_price_yet: "Votre hôte n'a pas encore fixé de prix en ligne.", already_paid: 'Cette réservation est déjà payée.',
      request_not_accepted: "Cette demande n'est pas encore acceptée.", payment_in_progress: 'Un paiement est déjà en préparation. Réessayez dans une minute.',
      disabled: "Le paiement crypto n'est pas disponible pour le moment.", failed: "La page de paiement n'a pas pu s'ouvrir. Réessayez plus tard.",
    },
    quoteTitle: 'Prix en ligne (crypto)', quoteHint: 'Facultatif. Les voyageurs qui paient en crypto paient ce montant en ligne ; les autres vous paient sur place.',
    saveQuote: 'Enregistrer le prix', savedQuote: 'Prix enregistré', clearQuote: 'Retirer le prix',
    quoteLocked: 'Un paiement est en cours ou terminé pour cette réservation : le prix ne peut plus changer.', noQuote: 'Pas encore de prix en ligne.',
  },
  ar: {
    pay: 'الدفع بالعملات المشفرة',
    status: {
      created: 'صفحة الدفع جاهزة', new: 'صفحة الدفع جاهزة', pending: 'في انتظار دفعتك', confirming: 'تم استلام الدفعة، جارٍ التأكيد على الشبكة',
      paid: 'مدفوع', invalid: 'الدفعة غير صالحة', expired: 'انتهت صلاحية صفحة الدفع', canceled: 'تم إلغاء الدفع', refunded: 'تم الاسترداد',
      partially_refunded: 'تم الاسترداد جزئيًا', failed: 'تعذّر إنشاء صفحة الدفع',
    },
    amount: 'المبلغ',
    adminTitle: 'رابط الدفع بالعملات المشفرة', adminHint: 'لطلب وافق عليه المضيف. استخدم المبلغ الذي أكده المضيف.',
    ref: 'مرجع الحجز', amountLabel: 'المبلغ', currency: 'العملة', create: 'إنشاء رابط الدفع', working: 'جارٍ الإنشاء…',
    created: 'تم إنشاء رابط الدفع', copy: 'نسخ الرابط', copied: 'تم النسخ', errRef: 'أدخل مرجعًا مثل MAT-1A2B3C4D.',
    errAmount: 'أدخل مبلغًا أكبر من 0، بمنزلتين عشريتين على الأكثر.', errCurrency: 'اختر EUR أو USD.', failed: 'تعذّر إنشاء رابط الدفع',
    payAmount: 'ادفع {amount} {currency} بالعملات المشفرة', opening: 'جارٍ فتح صفحة الدفع…',
    orOnSite: 'يمكنك أيضًا الدفع في عين المكان، كما اتفقت مع مضيفك.',
    checkoutErrors: {
      no_price_yet: 'لم يحدد مضيفك سعرًا للدفع عبر الإنترنت بعد.', already_paid: 'هذا الحجز مدفوع بالفعل.',
      request_not_accepted: 'لم يتم قبول هذا الطلب بعد.', payment_in_progress: 'يجري تحضير دفعة بالفعل. أعد المحاولة بعد دقيقة.',
      disabled: 'الدفع بالعملات المشفرة غير متاح حاليًا.', failed: 'تعذّر فتح صفحة الدفع. أعد المحاولة لاحقًا.',
    },
    quoteTitle: 'السعر عبر الإنترنت (عملات مشفرة)', quoteHint: 'اختياري. يدفع المسافرون الذين يستخدمون العملات المشفرة هذا المبلغ عبر الإنترنت، ويدفع الآخرون لك في عين المكان.',
    saveQuote: 'حفظ السعر', savedQuote: 'تم حفظ السعر', clearQuote: 'إزالة السعر',
    quoteLocked: 'توجد دفعة جارية أو مكتملة لهذا الحجز، لذا لم يعد بالإمكان تغيير السعر.', noQuote: 'لا يوجد سعر عبر الإنترنت بعد.',
  },
};
