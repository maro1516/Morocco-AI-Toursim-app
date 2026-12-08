// MSJ-217: database access for the company tools (Perk benchmark). Row Level Security and the guard
// triggers decide what each person may read or change; this module only maps rows to app types.
import { supabase, unwrap } from './supabaseClient';
import { isDemo, DemoWriteBlocked } from './demo';
import type { PerDiemRate, MileageRate } from './perDiem';

type Row = Record<string, any>;
const guardDemo = () => { if (isDemo()) throw new DemoWriteBlocked(); };

// ---------- MSJ-219: policy groups and blocked places ----------
export interface PolicyGroup {
  id: string; name: string; maxHotelPricePerNight: number; maxFlightPrice: number; allowedCategories: string[];
}
export interface BlockedProperty { id: string; name: string; reason: string }
export interface Member { id: string; name: string; email: string | null; policyGroupId: string | null }

const toGroup = (r: Row): PolicyGroup => ({
  id: r.id, name: r.name, maxHotelPricePerNight: Number(r.max_hotel_price_per_night),
  maxFlightPrice: Number(r.max_flight_price), allowedCategories: r.allowed_categories ?? [],
});

/** "Hotel, Meals , ,Transport" → ["Hotel", "Meals", "Transport"] (trimmed, no blanks, no duplicates). */
export function parseCategories(text: string): string[] {
  return [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))];
}

export const policyApi = {
  async listGroups(): Promise<PolicyGroup[]> {
    // The company's default group is the company policy (MSJ-367), edited on the Spend screen, not listed here.
    return unwrap(await supabase.from('policy_groups').select('*').eq('is_default', false).order('name'), 'Loading policy groups').map(toGroup);
  },
  async createGroup(companyId: string, g: Omit<PolicyGroup, 'id'>): Promise<PolicyGroup> {
    guardDemo();
    const row = unwrap(await supabase.from('policy_groups').insert({
      company_id: companyId, name: g.name.trim(), max_hotel_price_per_night: g.maxHotelPricePerNight,
      max_flight_price: g.maxFlightPrice, allowed_categories: g.allowedCategories,
    }).select('*').single(), 'Saving policy group');
    return toGroup(row);
  },
  async deleteGroup(id: string): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('policy_groups').delete().eq('id', id), 'Deleting policy group');
  },
  async listMembers(): Promise<Member[]> {
    const rows = unwrap(await supabase.from('profiles').select('id,name,email,policy_group_id').order('name'), 'Loading team');
    return rows.map((r: Row) => ({ id: r.id, name: r.name || r.email || '—', email: r.email ?? null, policyGroupId: r.policy_group_id ?? null }));
  },
  async assignGroup(userId: string, groupId: string | null): Promise<void> {
    guardDemo();
    unwrap(await supabase.rpc('set_policy_group', { _user: userId, _group: groupId }), 'Assigning policy group');
  },
  async listBlocked(): Promise<BlockedProperty[]> {
    const rows = unwrap(await supabase.from('blocked_properties').select('id,name,reason').order('name'), 'Loading blocked places');
    return rows.map((r: Row) => ({ id: r.id, name: r.name, reason: r.reason ?? '' }));
  },
  async addBlocked(companyId: string, name: string, reason: string): Promise<BlockedProperty> {
    guardDemo();
    const r = unwrap(await supabase.from('blocked_properties').insert({ company_id: companyId, name: name.trim(), reason: reason.trim() })
      .select('id,name,reason').single(), 'Blocking place');
    return { id: r.id, name: r.name, reason: r.reason ?? '' };
  },
  async removeBlocked(id: string): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('blocked_properties').delete().eq('id', id), 'Unblocking place');
  },
};

/** Roles that manage company policy (the database checks the same list). */
export const isPolicyManager = (roles: string[]) =>
  roles.some((r) => r === 'admin' || r === 'super_admin' || r === 'travel_manager' || r === 'finance_manager');
export const isFinance = (roles: string[]) => roles.some((r) => r === 'admin' || r === 'super_admin' || r === 'finance_manager');

// ---------- MSJ-220: card transactions, receipt matching, block until receipts ----------
export interface CompanyCard { id: string; lastFour: string; holderId: string; holderName: string; status: 'active' | 'frozen'; receiptBlocked: boolean }
export interface CardTxnRow {
  id: string; cardId: string; amount: number; currency: string; merchant: string; date: string;
  expenseId: string | null; hasReceipt: boolean;
}

const toTxn = (r: Row): CardTxnRow => ({
  id: r.id, cardId: r.card_id, amount: Number(r.amount), currency: r.currency, merchant: r.merchant, date: r.txn_date,
  expenseId: r.expense_id ?? null, hasReceipt: Boolean(r.expense?.receipt_path),
});

export const cardApi = {
  async listCards(): Promise<CompanyCard[]> {
    const cards = unwrap(await supabase.from('virtual_cards').select('id,last_four,user_id,status,receipt_blocked').order('last_four'), 'Loading cards');
    const ids = [...new Set(cards.map((c: Row) => c.user_id))];
    const people = ids.length
      ? unwrap(await supabase.from('profiles').select('id,name,email').in('id', ids), 'Loading cardholders')
      : [];
    const name = new Map(people.map((p: Row) => [p.id, p.name || p.email || '—']));
    return cards.map((c: Row) => ({
      id: c.id, lastFour: c.last_four, holderId: c.user_id, holderName: name.get(c.user_id) ?? '—',
      status: c.status, receiptBlocked: Boolean(c.receipt_blocked),
    }));
  },
  async listTransactions(limit = 200): Promise<CardTxnRow[]> {
    const rows = unwrap(await supabase.from('card_transactions')
      .select('id,card_id,amount,currency,merchant,txn_date,expense_id,expense:expenses(receipt_path)')
      .order('txn_date', { ascending: false }).limit(limit), 'Loading card transactions');
    return rows.map(toTxn);
  },
  async addTransaction(t: { cardId: string; amount: number; currency: string; merchant: string; date: string }): Promise<CardTxnRow> {
    guardDemo();
    const r = unwrap(await supabase.from('card_transactions').insert({
      card_id: t.cardId, amount: t.amount, currency: t.currency, merchant: t.merchant.trim(), txn_date: t.date,
    }).select('id,card_id,amount,currency,merchant,txn_date,expense_id,expense:expenses(receipt_path)').single(), 'Saving card transaction');
    return toTxn(r);
  },
  async getBlockDays(companyId: string): Promise<number | null> {
    const r = unwrap(await supabase.from('company_card_rules').select('block_after_days').eq('company_id', companyId).maybeSingle(), 'Loading card rule');
    return r?.block_after_days ?? null;
  },
  async setBlockDays(companyId: string, days: number | null): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('company_card_rules').upsert({ company_id: companyId, block_after_days: days }), 'Saving card rule');
  },
};

// ---------- MSJ-221: per diems and mileage ----------
export interface Trip { id: string; userId: string; country: string; city: string; start: string; end: string; purpose: string; perDiemExpenseId: string | null }
const toTrip = (r: Row): Trip => ({
  id: r.id, userId: r.user_id, country: r.country, city: r.city, start: r.start_date, end: r.end_date,
  purpose: r.purpose ?? '', perDiemExpenseId: r.per_diem_expense_id ?? null,
});

export const rateApi = {
  async listPerDiemRates(): Promise<PerDiemRate[]> {
    const rows = unwrap(await supabase.from('per_diem_rates').select('*').order('country').order('city', { nullsFirst: true }), 'Loading per diem rates');
    return rows.map((r: Row) => ({ id: r.id, country: r.country, city: r.city ?? null, dailyRate: Number(r.daily_rate), currency: r.currency, source: r.source }));
  },
  async addPerDiemRate(companyId: string, r: Omit<PerDiemRate, 'id'>): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('per_diem_rates').insert({
      company_id: companyId, country: r.country.trim(), city: r.city?.trim() || null, daily_rate: r.dailyRate, currency: r.currency, source: r.source.trim(),
    }), 'Saving per diem rate');
  },
  async removePerDiemRate(id: string): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('per_diem_rates').delete().eq('id', id), 'Removing per diem rate');
  },
  async getMileageRate(companyId: string): Promise<MileageRate> {
    const r = unwrap(await supabase.from('company_expense_rates').select('mileage_rate,mileage_currency,mileage_source').eq('company_id', companyId).maybeSingle(), 'Loading mileage rate');
    return { rate: r?.mileage_rate != null ? Number(r.mileage_rate) : null, currency: r?.mileage_currency ?? 'MAD', source: r?.mileage_source ?? null };
  },
  async setMileageRate(companyId: string, rate: number, currency: string, source: string): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('company_expense_rates').upsert({ company_id: companyId, mileage_rate: rate, mileage_currency: currency, mileage_source: source.trim() }), 'Saving mileage rate');
  },
  async listMyTrips(userId: string): Promise<Trip[]> {
    return unwrap(await supabase.from('business_trips').select('*').eq('user_id', userId).order('start_date', { ascending: false }), 'Loading trips').map(toTrip);
  },
  async addTrip(t: { country: string; city: string; start: string; end: string; purpose: string }): Promise<Trip> {
    guardDemo();
    return toTrip(unwrap(await supabase.from('business_trips').insert({
      country: t.country.trim(), city: t.city.trim(), start_date: t.start, end_date: t.end, purpose: t.purpose.trim(),
    }).select('*').single(), 'Saving trip'));
  },
  async claimPerDiem(tripId: string): Promise<string> {
    guardDemo();
    return unwrap(await supabase.rpc('claim_per_diem', { _trip: tripId }), 'Claiming per diem') as string;
  },
  async claimMileage(km: number, from: string, to: string, date: string): Promise<string> {
    guardDemo();
    return unwrap(await supabase.rpc('claim_mileage', { _km: km, _from: from, _to: to, _date: date }), 'Claiming mileage') as string;
  },
};

// ---------- MSJ-222: cost centres, spend dashboard, scheduled reports ----------
export interface CostCentre { id: string; code: string; name: string; kind: 'cost_centre' | 'project'; active: boolean }
export interface Breakdown { key: string; total: number }
export interface SpendDashboard {
  currency: 'MAD'; total: number; claims: number; complianceRate: number | null; otherCurrencies: Record<string, number>;
  byCategory: Breakdown[]; byCostCentre: Breakdown[]; topSpenders: Breakdown[]; byMonth: Breakdown[];
}
export interface ReportSchedule { id: string; frequency: 'weekly' | 'monthly'; recipientEmail: string; lastSentAt: string | null }

const toBreakdown = (v: unknown): Breakdown[] => (Array.isArray(v) ? v.map((x: Row) => ({ key: String(x.key), total: Number(x.total) })) : []);
export const toDashboard = (j: Row): SpendDashboard => ({
  currency: 'MAD', total: Number(j.total ?? 0), claims: Number(j.claims ?? 0),
  complianceRate: j.compliance_rate == null ? null : Number(j.compliance_rate),
  otherCurrencies: Object.fromEntries(Object.entries(j.other_currencies ?? {}).map(([k, n]) => [k, Number(n)])),
  byCategory: toBreakdown(j.by_category), byCostCentre: toBreakdown(j.by_cost_centre),
  topSpenders: toBreakdown(j.top_spenders), byMonth: toBreakdown(j.by_month),
});

export const spendApi = {
  async listCostCentres(): Promise<CostCentre[]> {
    const rows = unwrap(await supabase.from('cost_centres').select('id,code,name,kind,active').order('code'), 'Loading cost centres');
    return rows.map((r: Row) => ({ id: r.id, code: r.code, name: r.name, kind: r.kind, active: r.active }));
  },
  /** Cost centres when the table exists, else none (lets the app ship before migration 043 is applied). */
  async listCostCentresSafe(): Promise<CostCentre[]> {
    try { return await spendApi.listCostCentres(); } catch { return []; }
  },
  async addCostCentre(companyId: string, c: { code: string; name: string; kind: CostCentre['kind'] }): Promise<CostCentre> {
    guardDemo();
    const r = unwrap(await supabase.from('cost_centres').insert({ company_id: companyId, code: c.code.trim(), name: c.name.trim(), kind: c.kind })
      .select('id,code,name,kind,active').single(), 'Saving cost centre');
    return { id: r.id, code: r.code, name: r.name, kind: r.kind, active: r.active };
  },
  async setCostCentreActive(id: string, active: boolean): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('cost_centres').update({ active }).eq('id', id), 'Saving cost centre');
  },
  async dashboard(from?: string, to?: string): Promise<SpendDashboard> {
    const j = unwrap(await supabase.rpc('spend_dashboard', { _from: from || null, _to: to || null }), 'Loading spend dashboard');
    return toDashboard(j as Row);
  },
  async listSchedules(): Promise<ReportSchedule[]> {
    const rows = unwrap(await supabase.from('report_schedules').select('id,frequency,recipient_email,last_sent_at').order('created_at'), 'Loading report schedules');
    return rows.map((r: Row) => ({ id: r.id, frequency: r.frequency, recipientEmail: r.recipient_email, lastSentAt: r.last_sent_at ?? null }));
  },
  async addSchedule(companyId: string, frequency: ReportSchedule['frequency'], email: string): Promise<ReportSchedule> {
    guardDemo();
    const r = unwrap(await supabase.from('report_schedules').insert({ company_id: companyId, frequency, recipient_email: email.trim() })
      .select('id,frequency,recipient_email,last_sent_at').single(), 'Saving report schedule');
    return { id: r.id, frequency: r.frequency, recipientEmail: r.recipient_email, lastSentAt: r.last_sent_at ?? null };
  },
  async removeSchedule(id: string): Promise<void> {
    guardDemo();
    unwrap(await supabase.from('report_schedules').delete().eq('id', id), 'Removing report schedule');
  },
};

/** Adds each claim's ERP code from the company's cost centres (for exports). */
export function withErpCodes<T extends { costCentreId?: string | null }>(rows: T[], centres: CostCentre[]): (T & { costCentreCode: string | null })[] {
  const code = new Map(centres.map((c) => [c.id, c.code]));
  return rows.map((r) => ({ ...r, costCentreCode: r.costCentreId ? code.get(r.costCentreId) ?? null : null }));
}

// ---------- MSJ-223: supplier invoices and duplicates ----------
export interface SupplierInvoice {
  id: string; supplier: string; invoiceNumber: string | null; amount: number; currency: string; taxAmount: number;
  invoiceDate: string; dueDate: string | null; filePath: string | null; fileHash: string | null; bookingId: string | null;
  status: 'pending' | 'approved' | 'rejected'; approvalStep: 'manager' | 'finance' | null; approverId: string | null;
  submittedBy: string | null; createdAt: string;
}
/** status is null when the match is a colleague's invoice the caller cannot read (only the warning is shown). */
export interface DuplicateHit { id: string; supplier: string; amount: number; currency: string; date: string; status: string | null; reason: string }
export interface NewInvoice { supplier: string; invoiceNumber?: string; amount: number; currency: string; taxAmount: number; invoiceDate: string; dueDate?: string; bookingId?: string }

const toInvoice = (r: Row): SupplierInvoice => ({
  id: r.id, supplier: r.supplier, invoiceNumber: r.invoice_number ?? null, amount: Number(r.amount), currency: r.currency,
  taxAmount: Number(r.tax_amount), invoiceDate: r.invoice_date, dueDate: r.due_date ?? null, filePath: r.file_path ?? null,
  fileHash: r.file_hash ?? null, bookingId: r.booking_id ?? null, status: r.status, approvalStep: r.approval_step ?? null,
  approverId: r.approver_id ?? null, submittedBy: r.submitted_by ?? null, createdAt: r.created_at,
});

const INVOICE_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
export const MAX_INVOICE_BYTES = 10 * 1024 * 1024;
export const invoiceFileOk = (f: File) => INVOICE_TYPES.includes(f.type) && f.size <= MAX_INVOICE_BYTES;

export const invoiceApi = {
  async list(): Promise<SupplierInvoice[]> {
    return unwrap(await supabase.from('supplier_invoices').select('*').order('created_at', { ascending: false }).limit(200), 'Loading invoices').map(toInvoice);
  },
  async findDuplicates(i: NewInvoice, fileHash?: string | null): Promise<DuplicateHit[]> {
    const rows = unwrap(await supabase.rpc('find_duplicate_invoices', {
      _supplier: i.supplier, _amount: i.amount, _invoice_date: i.invoiceDate, _invoice_number: i.invoiceNumber || null, _file_hash: fileHash ?? null,
    }), 'Checking duplicates') as Row[];
    return (rows ?? []).map((r) => ({ id: r.id, supplier: r.supplier, amount: Number(r.amount), currency: r.currency, date: r.invoice_date, status: r.status, reason: r.reason }));
  },
  /** Uploads the file to the company folder (private bucket), then saves the invoice; the database routes it. */
  async submit(companyId: string, i: NewInvoice, file: File | null, fileHash: string | null): Promise<SupplierInvoice> {
    guardDemo();
    let path: string | null = null;
    if (file) {
      const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
      path = `${companyId}/${crypto.randomUUID()}.${ext}`;
      unwrap(await supabase.storage.from('invoices').upload(path, file, { contentType: file.type, upsert: false }), 'Uploading invoice');
    }
    return toInvoice(unwrap(await supabase.from('supplier_invoices').insert({
      supplier: i.supplier.trim(), invoice_number: i.invoiceNumber?.trim() || null, amount: i.amount, currency: i.currency,
      tax_amount: i.taxAmount, invoice_date: i.invoiceDate, due_date: i.dueDate || null, booking_id: i.bookingId || null,
      file_path: path, file_hash: fileHash,
    }).select('*').single(), 'Saving invoice'));
  },
  async decide(id: string, approve: boolean): Promise<string> {
    guardDemo();
    return unwrap(await supabase.rpc('decide_invoice', { _id: id, _approve: approve }), 'Saving decision') as string;
  },
  async fileUrl(path: string): Promise<string> {
    return unwrap(await supabase.storage.from('invoices').createSignedUrl(path, 300), 'Opening invoice').signedUrl;
  },
  async findDuplicateExpenses(merchant: string, amount: number, date: string): Promise<DuplicateHit[]> {
    const rows = unwrap(await supabase.rpc('find_duplicate_expenses', { _merchant: merchant, _amount: amount, _date: date }), 'Checking duplicates') as Row[];
    return (rows ?? []).map((r) => ({ id: r.id, supplier: r.merchant, amount: Number(r.amount), currency: r.currency, date: r.expense_date, status: r.status, reason: 'same_amount_date' }));
  },
};

// ---------- MSJ-225: duty of care ----------
export interface TravellerTrip { tripId: string; userId: string; traveller: string; country: string; city: string; start: string; end: string }

export const dutyApi = {
  async travellers(from: string, to: string): Promise<TravellerTrip[]> {
    const rows = unwrap(await supabase.rpc('company_travellers', { _from: from, _to: to }), 'Loading travellers') as Row[];
    return (rows ?? []).map((r) => ({ tripId: r.trip_id, userId: r.user_id, traveller: r.traveller, country: r.country, city: r.city, start: r.start_date, end: r.end_date }));
  },
  async getOptOut(userId: string): Promise<boolean> {
    const r = unwrap(await supabase.from('profiles').select('duty_of_care_opt_out').eq('id', userId).maybeSingle(), 'Loading your setting');
    return Boolean(r?.duty_of_care_opt_out);
  },
  async setOptOut(optOut: boolean): Promise<void> {
    guardDemo();
    unwrap(await supabase.rpc('set_duty_of_care_opt_out', { _opt_out: optOut }), 'Saving your setting');
  },
};

/** Trips grouped by city, busiest first. */
export function groupByCity(trips: TravellerTrip[]): { city: string; country: string; trips: TravellerTrip[] }[] {
  const m = new Map<string, { city: string; country: string; trips: TravellerTrip[] }>();
  for (const t of trips) {
    const k = `${t.city.trim().toLowerCase()}|${t.country.trim().toLowerCase()}`;
    if (!m.has(k)) m.set(k, { city: t.city.trim(), country: t.country.trim(), trips: [] });
    m.get(k)!.trips.push(t);
  }
  return [...m.values()].sort((a, b) => b.trips.length - a.trips.length || a.city.localeCompare(b.city));
}
