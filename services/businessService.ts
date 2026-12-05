// MSJ-217: database access for the company tools (Perk benchmark). Row Level Security and the guard
// triggers decide what each person may read or change; this module only maps rows to app types.
import { supabase, unwrap } from './supabaseClient';
import { isDemo, DemoWriteBlocked } from './demo';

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
    return unwrap(await supabase.from('policy_groups').select('*').order('name'), 'Loading policy groups').map(toGroup);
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
