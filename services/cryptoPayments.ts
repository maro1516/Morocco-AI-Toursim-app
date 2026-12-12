// MSJ-108: crypto payments through a hosted checkout (CoinGate), off by default.
// The browser never talks to CoinGate and holds no secret: the admin asks the `crypto-pay` Edge Function for a
// payment page, and travellers read the status of their own payments with their request token.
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
  },
};
