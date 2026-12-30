import { isDemo, DemoWriteBlocked } from './demo';

/** One ISO week of product figures (MSJ-121), computed by public.weekly_metrics. */
export interface WeeklyMetrics {
  week_start: string; new_users: number; activated_users: number; consented_sessions: number;
  itineraries_generated: number; booking_requests: number; bookings_confirmed: number; confirmed_amount: number;
  active_users: number; retained_users: number; ai_tokens: number; feedback_count: number; feedback_avg: number | null;
}
// All database access goes through this module. Row Level Security decides
// what each signed-in user can read or change; this layer only maps rows
// (snake_case) to the app's types (camelCase).
import { supabase, unwrap } from './supabaseClient';
import { toVatLine, type VatLine } from './vat';
import { getCurrentUser, refreshSession } from './session';
import {
  AuditLog, Booking, City, Expense, Place, SavedItinerary, Stall, TravelPolicy, User, UserRole, VirtualCard,
} from '../types';

type Row = Record<string, any>;

export interface StallApplication {
  id: string; ownerName: string; stallName: string; description: string;
  kind: 'artisan' | 'business' | 'guide'; category?: string; city?: string; contactEmail?: string;
  status: 'pending' | 'approved' | 'rejected'; createdAt: string;
}

// ---------- mappers ----------
const toStall = (r: Row): Stall => ({
  id: r.id, name: r.name, owner: r.owner_name, description: r.description,
  image: r.image_url ?? '', products: r.products ?? [], rating: Number(r.rating),
  ...(r.city_id ? { cityId: String(r.city_id) } : {}),
});
const toBooking = (r: Row): Booking => ({
  id: r.id, userId: r.user_id, type: r.type, itemName: r.item_name, date: r.booking_date,
  amount: Number(r.amount), status: r.status, customerName: r.customer_name,
});
const toExpense = (r: Row): Expense => ({
  id: r.id, userId: r.user_id, amount: Number(r.amount), currency: r.currency, category: r.category,
  date: r.expense_date, merchant: r.merchant, status: r.status, isCompliant: r.is_compliant,
  receiptUrl: r.receipt_path ?? undefined, taxAmount: Number(r.tax_amount), supplierIce: r.supplier_ice ?? null,
  approvalPath: r.approval_path ?? undefined, approvalStep: r.approval_step ?? null, approverId: r.approver_id ?? null,
  costCentreId: r.cost_centre_id ?? null, kind: r.kind ?? 'standard',
});
const toCard = (r: Row): VirtualCard => ({
  id: r.id, userId: r.user_id, lastFour: r.last_four, expiry: r.expiry,
  limit: Number(r.spend_limit), spent: Number(r.spent), status: r.status,
});
const toPolicy = (r: Row): TravelPolicy => ({
  id: r.id, companyId: r.company_id, maxHotelPricePerNight: Number(r.max_hotel_price_per_night),
  maxFlightPrice: Number(r.max_flight_price), allowedCategories: r.allowed_categories ?? [],
});
const toItinerary = (r: Row): SavedItinerary => ({
  id: r.id, userId: r.user_id, title: r.title, summary: r.summary, itinerary: r.items ?? [],
  culturalAdvice: r.cultural_advice ?? [], style: r.style, isBusinessTrip: r.is_business_trip,
  businessHours: r.business_hours, createdAt: r.created_at,
});
const toAuditLog = (r: Row): AuditLog => ({
  id: String(r.id), action: r.action, details: r.details, userId: r.user_id ?? '',
  status: r.status, timestamp: r.created_at, companyId: r.company_id ?? undefined,
});

/** Calls `load` now and again whenever `table` changes; returns an unsubscribe. */
function watch<T>(table: string, load: () => Promise<T>, onData: (data: T) => void, filter?: string) {
  const run = () => load().then(onData).catch((e) => console.error(`Loading ${table} failed`, e));
  run();
  const channel = supabase
    .channel(`watch-${table}-${filter ?? 'all'}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, run)
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export const dataService = {
  // ---------- marketplace ----------
  async getStalls(): Promise<Stall[]> {
    const rows = unwrap(await supabase.from('stalls').select('*').order('rating', { ascending: false }), 'Loading stalls');
    return rows.map(toStall);
  },
  subscribeToStalls(callback: (stalls: Stall[]) => void) {
    return watch('stalls', () => dataService.getStalls(), callback);
  },
  async saveStall(stall: Omit<Stall, 'id'> & { id?: string }) {
    const row = {
      name: stall.name, owner_name: stall.owner, description: stall.description,
      image_url: stall.image, products: stall.products, rating: stall.rating,
    };
    unwrap(await supabase.from('stalls').insert(row).select('id').single(), 'Saving stall');
  },

  // ---------- admin insights (S2-02, S2-04, S2-13, S3-11) ----------
  /** Admin only: platform figures, journey funnel, recent client errors and AI cost, all computed in SQL. */
  async getAdminInsights(days = 30) {
    const [metrics, funnel, errors, cost, weekly, feedback] = await Promise.all([
      supabase.rpc('platform_metrics').single(),
      supabase.rpc('analytics_funnel', { p_days: days }),
      supabase.from('client_errors').select('id, message, url, release, created_at').order('created_at', { ascending: false }).limit(20),
      supabase.rpc('ai_cost_summary', { p_days: days }).single(),
      supabase.rpc('weekly_metrics', { p_weeks: 8 }),
      supabase.from('feedback').select('id, rating, message, path, created_at').order('created_at', { ascending: false }).limit(20),
    ]);
    return {
      weekly: (unwrap(weekly, 'Loading weekly metrics') ?? []) as WeeklyMetrics[],
      feedback: (unwrap(feedback, 'Loading feedback') ?? []) as { id: number; rating: number; message: string | null; path: string | null; created_at: string }[],
      metrics: unwrap(metrics, 'Loading metrics') as Record<string, number>,
      funnel: (unwrap(funnel, 'Loading funnel') ?? []) as { name: string; sessions: number; events: number }[],
      errors: (unwrap(errors, 'Loading errors') ?? []) as { id: number; message: string; url: string | null; release: string | null; created_at: string }[],
      cost: unwrap(cost, 'Loading AI cost') as { calls: number; tokens: number; signed_in_users: number; guest_keys: number; usd_per_million_tokens: number | null; est_cost_usd: number | null; est_cost_per_user_usd: number | null },
    };
  },

  /** Anyone, signed in or not: a 1-5 rating and an optional comment (MSJ-61). */
  async sendFeedback(rating: number, message: string) {
    if (isDemo()) throw new DemoWriteBlocked();
    const r = Math.round(rating);
    if (r < 1 || r > 5) throw new Error('Pick a rating from 1 to 5.');
    unwrap(await supabase.from('feedback').insert({
      rating: r, message: message.trim().slice(0, 1000) || null,
      path: window.location.pathname.slice(0, 200), release: (import.meta.env.VITE_RELEASE as string | undefined)?.slice(0, 40) ?? null,
    }), 'Sending feedback');
  },

  // ---------- privacy (S3-03) ----------
  /** Everything stored about the signed-in user, as one JSON-ready object (RLS returns only their rows). */
  async exportMyData() {
    const user = getCurrentUser();
    if (!user) throw new Error('Sign in to export your data.');
    const own = <T,>(r: { data: T[] | null; error: { message: string } | null }, what: string) => unwrap(r, what) ?? [];
    const [profile, roles, bookings, itineraries, expenses, cards, applications] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase.from('user_roles').select('role, created_at').eq('user_id', user.id),
      supabase.from('bookings').select('*').eq('user_id', user.id),
      supabase.from('saved_itineraries').select('*').eq('user_id', user.id),
      supabase.from('expenses').select('*').eq('user_id', user.id),
      supabase.from('virtual_cards').select('id, last_four, expiry, spend_limit, spent, status, created_at').eq('user_id', user.id),
      supabase.from('stall_applications').select('*').eq('user_id', user.id),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      profile: unwrap(profile, 'Exporting profile'),
      roles: own(roles, 'Exporting roles'),
      bookings: own(bookings, 'Exporting bookings'),
      itineraries: own(itineraries, 'Exporting itineraries'),
      expenses: own(expenses, 'Exporting expenses'),
      cards: own(cards, 'Exporting cards'),
      sellerApplications: own(applications, 'Exporting applications'),
    };
  },
  // ---------- companies (MSJ-40, admins; RPCs check the role) ----------
  async listCompanies() {
    return (unwrap(await supabase.rpc('admin_companies'), 'Loading companies') ?? []) as { id: string; name: string; members: number; pending_invites: number; created_at: string }[];
  },
  async createCompany(name: string): Promise<string> {
    if (isDemo()) throw new DemoWriteBlocked();
    if (!name.trim()) throw new Error('Enter a company name.');
    return unwrap(await supabase.rpc('admin_create_company', { p_name: name.trim() }), 'Creating company') as string;
  },
  /** Records the invite (links an existing account at once) and, for new people, emails the sign-up link. */
  async inviteToCompany(companyId: string, email: string, role: 'employee' | 'finance_manager' | 'travel_manager'): Promise<'linked' | 'invited' | 'recorded'> {
    if (isDemo()) throw new DemoWriteBlocked();
    const result = unwrap(await supabase.rpc('admin_invite_to_company', { p_company: companyId, p_email: email, p_role: role }), 'Inviting') as 'linked' | 'invited';
    if (result === 'linked') return result;
    const { error } = await supabase.functions.invoke('account', { body: { action: 'invite', email } });
    return error ? 'recorded' : 'invited';
  },

  /** Permanently deletes the account (Edge Function `account`), then signs out. */
  async deleteMyAccount() {
    const { error } = await supabase.functions.invoke('account', { body: { action: 'delete', confirm: 'DELETE' } });
    if (error) throw new Error('Could not delete the account. Please try again or write to privacy@moroccoaitour.com.');
    await supabase.auth.signOut();
  },

  // ---------- destinations ----------
  /** Admin / hotel manager only (RLS): adds a curated place to a city. */
  async addPlace(city: City, place: Pick<Place, 'name' | 'category' | 'description' | 'price'>): Promise<Place> {
    const row = unwrap(
      await supabase.from('places').insert({
        id: `usr-${crypto.randomUUID()}`, city_id: city.id, name: place.name.slice(0, 200),
        description: place.description.slice(0, 1000), category: place.category, price: place.price,
        image_url: city.image, sort_order: 1000,
      }).select('*').single(),
      'Adding place',
    );
    return { id: row.id, name: row.name, description: row.description, category: row.category, price: Number(row.price), image: row.image_url ?? '' };
  },

  /** Artisans, businesses and guides apply to sell; an admin reviews before a stall goes live. */
  async submitStallApplication(a: {
    ownerName: string; stallName: string; description: string; kind: 'artisan' | 'business' | 'guide';
    category?: string; city?: string; contactEmail?: string;
  }) {
    if (!getCurrentUser()) throw new Error('Please sign in to apply.');
    unwrap(
      await supabase.from('stall_applications').insert({
        owner_name: a.ownerName.slice(0, 200), stall_name: a.stallName.slice(0, 200), description: a.description.slice(0, 2000),
        kind: a.kind, category: a.category ?? null, city: a.city ?? null, contact_email: a.contactEmail ?? null,
      }).select('id').single(),
      'Submitting application',
    );
  },

  /** Admin only (RLS). */
  async listStallApplications(): Promise<StallApplication[]> {
    const rows = unwrap(
      await supabase.from('stall_applications').select('*').order('created_at', { ascending: false }),
      'Loading applications',
    );
    return rows.map((r: Row) => ({
      id: r.id, ownerName: r.owner_name, stallName: r.stall_name, description: r.description, kind: r.kind,
      category: r.category ?? undefined, city: r.city ?? undefined, contactEmail: r.contact_email ?? undefined,
      status: r.status, createdAt: r.created_at,
    }));
  },
  /** Admin only: approve (creates the live stall) or decline, in one transaction. */
  async reviewStallApplication(app: StallApplication, approve: boolean) {
    unwrap(await supabase.rpc('review_stall_application', { p_id: app.id, p_approve: approve }), 'Reviewing application');
  },

  // ---------- itineraries ----------
  async saveItinerary(it: Omit<SavedItinerary, 'id' | 'userId' | 'createdAt'>): Promise<SavedItinerary> {
    const row = {
      title: it.title.slice(0, 200), summary: it.summary ?? '', items: it.itinerary,
      cultural_advice: it.culturalAdvice ?? [], style: it.style,
      is_business_trip: it.isBusinessTrip ?? false, business_hours: it.businessHours ?? 24,
    };
    return toItinerary(unwrap(await supabase.from('saved_itineraries').insert(row).select('*').single(), 'Saving itinerary'));
  },
  async getItineraries(): Promise<SavedItinerary[]> {
    const rows = unwrap(
      await supabase.from('saved_itineraries').select('*').order('created_at', { ascending: false }),
      'Loading itineraries',
    );
    return rows.map(toItinerary);
  },
  /** Deletes one of the signed-in user's saved trips (RLS limits it to their own rows). */
  async deleteItinerary(id: string): Promise<void> {
    unwrap(await supabase.from('saved_itineraries').delete().eq('id', id).select('id'), 'Deleting itinerary');
  },

  // ---------- audit ----------
  /** Best effort: an audit write must never break the action being audited. */
  async saveAuditLog(log: { action: string; details: string; status: 'success' | 'failure' }) {
    if (!getCurrentUser()) return;
    const { error } = await supabase.from('audit_logs').insert({
      action: log.action.slice(0, 200), details: log.details.slice(0, 2000), status: log.status,
    });
    if (error) console.warn('Audit log not saved:', error.message);
  },
  async getAuditLogs(limit = 200): Promise<AuditLog[]> {
    const rows = unwrap(
      await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(limit),
      'Loading audit logs',
    );
    return rows.map(toAuditLog);
  },

  // ---------- bookings ----------
  /** `adultConfirmed` must be true: the database refuses a request without it (MSJ-161). */
  async saveBooking(b: Omit<Booking, 'id' | 'userId' | 'status'> & { adultConfirmed: boolean }): Promise<Booking> {
    const row = {
      type: b.type, item_name: b.itemName.slice(0, 200), booking_date: b.date,
      amount: b.amount, customer_name: b.customerName.slice(0, 200),
      adult_confirmed: b.adultConfirmed,
    };
    return toBooking(unwrap(await supabase.from('bookings').insert(row).select('*').single(), 'Saving booking'));
  },
  async getBookings(): Promise<Booking[]> {
    const rows = unwrap(
      await supabase.from('bookings').select('*').order('booking_date', { ascending: false }),
      'Loading bookings',
    );
    return rows.map(toBooking);
  },
  async updateBookingStatus(id: string, status: Booking['status']) {
    unwrap(await supabase.from('bookings').update({ status }).eq('id', id).select('id').single(), 'Updating booking');
  },

  // ---------- spend ----------
  /** Uploads a receipt to the private bucket under the user's folder (RLS) and returns its path. */
  async uploadReceipt(file: File): Promise<string> {
    const user = getCurrentUser();
    if (!user) throw new Error('Sign in to attach receipts.');
    const ext = file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1];
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    unwrap(await supabase.storage.from('receipts').upload(path, file, { contentType: file.type }), 'Uploading receipt');
    return path;
  },
  async getExpenses(): Promise<Expense[]> {
    const rows = unwrap(
      await supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
      'Loading expenses',
    );
    return rows.map(toExpense);
  },
  subscribeToUserExpenses(userId: string, callback: (expenses: Expense[]) => void) {
    return watch('expenses', () => dataService.getExpenses(), callback, `user_id=eq.${userId}`);
  },
  async addExpense(e: Omit<Expense, 'id' | 'userId' | 'status' | 'isCompliant'>): Promise<Expense> {
    if (isDemo()) throw new DemoWriteBlocked();
    const row = {
      amount: e.amount, currency: e.currency, category: e.category, merchant: e.merchant,
      expense_date: e.date, tax_amount: e.taxAmount ?? 0, receipt_path: e.receiptUrl ?? null,
      // MSJ-34: only sent when given, so saving still works before migration 024 is applied.
      ...(e.supplierIce ? { supplier_ice: e.supplierIce } : {}),
      // MSJ-222: same rule, before migration 043 is applied.
      ...(e.costCentreId ? { cost_centre_id: e.costCentreId } : {}),
    };
    return toExpense(unwrap(await supabase.from('expenses').insert(row).select('*').single(), 'Saving expense'));
  },
  /** VAT per expense the caller may see (view vat_lines; rules in public.vat_rules). MSJ-34 */
  async getVatLines(): Promise<VatLine[]> {
    const rows = unwrap(
      await supabase.from('vat_lines').select('*').order('expense_date', { ascending: false }),
      'Loading the VAT report',
    );
    return rows.map(toVatLine);
  },
  /** Claims this person can decide right now (view approval_queue; RLS decides who sees what). MSJ-218 */
  async getApprovalQueue(): Promise<Expense[]> {
    const rows = unwrap(
      await supabase.from('approval_queue').select('*').order('expense_date', { ascending: true }),
      'Loading approvals',
    );
    return rows.map(toExpense);
  },
  /** Approves or rejects claims in one call. Claims the caller may not decide are skipped, not errors. */
  async decideExpenses(ids: string[], approve: boolean): Promise<{ decided: number; skipped: number }> {
    if (isDemo()) throw new DemoWriteBlocked();
    const res = unwrap(await supabase.rpc('decide_expenses', { p_ids: ids, p_approve: approve }), 'Saving decisions');
    return { decided: Number(res.decided), skipped: Number(res.skipped) };
  },
  /** Finance managers: the people in their company and who approves each of them. */
  async getCompanyApprovers(): Promise<{ id: string; name: string; email: string | null; managerId: string | null }[]> {
    const rows = unwrap(await supabase.from('profiles').select('id,name,email,manager_id').order('name'), 'Loading team');
    return rows.map((r: Row) => ({ id: r.id, name: r.name, email: r.email ?? null, managerId: r.manager_id ?? null }));
  },
  async setApprovalManager(userId: string, managerId: string | null): Promise<void> {
    if (isDemo()) throw new DemoWriteBlocked();
    unwrap(await supabase.rpc('set_approval_manager', { p_user: userId, p_manager: managerId }), 'Saving approver');
  },
  /** The company's MAD limit above which a manager is not enough (default 500 when no rule is saved). */
  async getApprovalLimit(companyId: string): Promise<number> {
    const row = unwrap(
      await supabase.from('company_approval_rules').select('manager_limit').eq('company_id', companyId).maybeSingle(),
      'Loading approval rules',
    );
    return row ? Number(row.manager_limit) : 500;
  },
  async saveApprovalLimit(companyId: string, limit: number): Promise<void> {
    if (isDemo()) throw new DemoWriteBlocked();
    unwrap(
      await supabase.from('company_approval_rules').upsert({ company_id: companyId, manager_limit: limit }),
      'Saving approval limit',
    );
  },
  async getCards(): Promise<VirtualCard[]> {
    const rows = unwrap(await supabase.from('virtual_cards').select('*'), 'Loading cards');
    return rows.map(toCard);
  },
  subscribeToUserCards(userId: string, callback: (cards: VirtualCard[]) => void) {
    return watch('virtual_cards', () => dataService.getCards(), callback, `user_id=eq.${userId}`);
  },
  /** Freeze or unfreeze a card. Cardholders may only change the status (enforced by private.cards_guard). */
  async setCardStatus(id: string, status: VirtualCard['status']): Promise<VirtualCard> {
    if (isDemo()) throw new DemoWriteBlocked();
    return toCard(unwrap(await supabase.from('virtual_cards').update({ status }).eq('id', id).select('*').single(), 'Updating card'));
  },
  /** Saves the company's enforced limits: the company's default policy group (MSJ-367).
   *  Travel managers, finance managers and admins; RLS checks the role. */
  async saveTravelPolicy(p: Omit<TravelPolicy, 'id'> & { id?: string }): Promise<TravelPolicy> {
    if (isDemo()) throw new DemoWriteBlocked();
    const row = {
      company_id: p.companyId, max_hotel_price_per_night: p.maxHotelPricePerNight,
      max_flight_price: p.maxFlightPrice, allowed_categories: p.allowedCategories,
    };
    const res = p.id
      ? await supabase.from('policy_groups').update(row).eq('id', p.id).eq('is_default', true).select('*').single()
      : await supabase.from('policy_groups').insert({ ...row, name: 'Company policy', is_default: true }).select('*').single();
    return toPolicy(unwrap(res, 'Saving travel policy'));
  },
  /** The company policy = the company's default policy group (MSJ-367). */
  async getTravelPolicy(companyId?: string): Promise<TravelPolicy | null> {
    if (!companyId) return null;
    const row = unwrap(
      await supabase.from('policy_groups').select('*').eq('company_id', companyId).eq('is_default', true).maybeSingle(),
      'Loading travel policy',
    );
    return row ? toPolicy(row) : null;
  },

  // ---------- users ----------
  async toggleFavorite(itemId: string) {
    const user = getCurrentUser();
    if (!user) throw new Error('Sign in to save favourites');
    const current = user.favorites ?? [];
    const favorites = current.includes(itemId) ? current.filter((f) => f !== itemId) : [...current, itemId];
    unwrap(await supabase.from('profiles').update({ favorites }).eq('id', user.id).select('id').single(), 'Saving favourites');
    await refreshSession();
  },
  /** Admin only (enforced by RLS): every profile with its roles. */
  async listUsers(): Promise<User[]> {
    const [profiles, roles] = await Promise.all([
      supabase.from('profiles').select('id,email,name,avatar_url,favorites,company_id').order('created_at'),
      supabase.from('user_roles').select('user_id,role'),
    ]);
    const roleRows = unwrap(roles, 'Loading roles') as { user_id: string; role: UserRole }[];
    return unwrap(profiles, 'Loading users').map((p: Row) => {
      const owned = roleRows.filter((r) => r.user_id === p.id).map((r) => r.role);
      return {
        id: p.id, email: p.email ?? '', name: p.name, avatar: p.avatar_url ?? undefined,
        favorites: p.favorites ?? [], companyId: p.company_id ?? undefined,
        role: owned.includes('admin') || owned.includes('super_admin') ? 'admin' : owned.find((r) => r !== 'user') ?? 'user', roles: owned,
        isSuperAdmin: owned.includes('super_admin'),
      };
    });
  },
  /** Admin only: replaces a user's non-base role (every account keeps 'user'). */
  /** Granting or removing 'admin' needs a super admin; 'super_admin' is never changed from the app. */
  async setUserRole(userId: string, role: UserRole) {
    if (role === 'super_admin') throw new Error('The super admin role is managed by the platform owner only.');
    const held = (unwrap(await supabase.from('user_roles').select('role').eq('user_id', userId), 'Loading roles') as { role: UserRole }[]).map((r) => r.role);
    if (held.includes('super_admin')) throw new Error('A super admin\'s roles cannot be changed here.');
    // The database refuses these too; checking first avoids a half-applied change.
    if ((role === 'admin' || held.includes('admin')) && !getCurrentUser()?.isSuperAdmin) {
      throw new Error('Only a super admin can grant or remove the admin role.');
    }
    unwrap(await supabase.from('user_roles').delete().eq('user_id', userId).not('role', 'in', '(user,super_admin)'), 'Updating role');
    if (role !== 'user') {
      unwrap(await supabase.from('user_roles').insert({ user_id: userId, role }), 'Updating role');
    }
  },
};
