// MSJ-495: the partner space reads the tenant lifecycle from the database (migration 20261212000100, MSJ-494).
//   draft → submitted → verified → active → suspended → offboarded
// Members only send their file for review or take it back; everything else is the admin's. The rules below
// mirror private.lifecycle_allowed() and private.required_checks() so the screen can explain them; the
// database checks them again and is the only judge.
import { supabase, isSupabaseConfigured } from './supabaseClient';

export const LIFECYCLE = ['draft', 'submitted', 'verified', 'active', 'suspended', 'offboarded'] as const;
export type LifecycleStatus = (typeof LIFECYCLE)[number];
/** The four steps a new partner goes through; suspended and offboarded are side states. */
export const ONBOARDING_STEPS: readonly LifecycleStatus[] = ['draft', 'submitted', 'verified', 'active'];

export const CHECK_KINDS = [
  'identity', 'business_registration', 'tourism_licence', 'travel_agency_licence', 'liability_insurance',
  'food_hygiene', 'driving_licence', 'vehicle_insurance',
] as const;
export type CheckKind = (typeof CHECK_KINDS)[number];

const REQUIRED: Record<string, CheckKind[]> = {
  riad: ['identity', 'business_registration', 'tourism_licence'],
  agency: ['identity', 'business_registration', 'travel_agency_licence'],
  experience: ['identity', 'liability_insurance'],
  bazaar: ['identity'],
  restaurant: ['identity', 'business_registration', 'food_hygiene'],
  chauffeur: ['identity', 'driving_licence', 'vehicle_insurance'],
  client_company: ['business_registration'],
};
/** Same list as private.required_checks(kind). */
export const requiredChecks = (kind: string): CheckKind[] => REQUIRED[kind] ?? ['identity'];

const ADMIN_MOVES: ReadonlyArray<[LifecycleStatus, LifecycleStatus]> = [
  ['submitted', 'verified'], ['verified', 'active'], ['active', 'suspended'], ['verified', 'suspended'],
  ['suspended', 'active'], ['active', 'offboarded'], ['suspended', 'offboarded'], ['verified', 'offboarded'],
  ['submitted', 'offboarded'], ['draft', 'offboarded'],
];
/** Same rule as private.lifecycle_allowed(from, to, admin). */
export function canMove(from: LifecycleStatus, to: LifecycleStatus, admin: boolean): boolean {
  if (from === to) return true;
  if ((from === 'draft' && to === 'submitted') || (from === 'submitted' && to === 'draft')) return true;
  return admin && ADMIN_MOVES.some(([a, b]) => a === from && b === to);
}

export interface MyOrganisation {
  id: string;
  kind: string;
  name: string;
  lifecycle_status: LifecycleStatus;
  published: boolean;
  status_reason: string | null;
  roles: string[];
  required_checks: string[];
  passed_checks: string[];
  expiring_checks: string[];
  offers_published: number;
}

export type NextStep =
  | 'submit'          // draft: send the file for review
  | 'wait_review'     // submitted: the team checks the documents
  | 'wait_activation' // verified: the team switches the listing on
  | 'renew_checks'    // active, a check ends within 30 days
  | 'add_offer'       // active, nothing published yet
  | 'all_set'         // active, offers published, checks in date
  | 'suspended'       // suspended: read the reason, contact support
  | 'closed';         // offboarded

export function nextStep(o: Pick<MyOrganisation, 'lifecycle_status' | 'expiring_checks' | 'offers_published'>): NextStep {
  switch (o.lifecycle_status) {
    case 'draft': return 'submit';
    case 'submitted': return 'wait_review';
    case 'verified': return 'wait_activation';
    case 'suspended': return 'suspended';
    case 'offboarded': return 'closed';
    default:
      if (o.expiring_checks.length) return 'renew_checks';
      return o.offers_published > 0 ? 'all_set' : 'add_offer';
  }
}

/** Checks the team still has to record before it can verify the organisation. */
export const missingChecks = (o: Pick<MyOrganisation, 'required_checks' | 'passed_checks'>): string[] =>
  o.required_checks.filter((c) => !o.passed_checks.includes(c));

export interface DomainEvent {
  id: number;
  occurred_at: string;
  event_type: string;
  subject_type: string;
  data: Record<string, unknown>;
}

const ensure = () => { if (!isSupabaseConfigured) throw new Error('not_configured'); };

export async function loadMyOrganisations(): Promise<MyOrganisation[]> {
  ensure();
  const { data, error } = await supabase.rpc('my_organisations');
  if (error) throw new Error(error.message);
  return (data ?? []) as MyOrganisation[];
}

export async function loadOrganisationEvents(orgId: string, limit = 20): Promise<DomainEvent[]> {
  ensure();
  const { data, error } = await supabase
    .from('domain_events')
    .select('id, occurred_at, event_type, subject_type, data')
    .eq('organisation_id', orgId)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as DomainEvent[];
}

/** Sends the file for review, or takes it back (withdraw). Returns the new status set by the database. */
export async function submitForReview(orgId: string, withdraw = false): Promise<LifecycleStatus> {
  ensure();
  const { data, error } = await supabase.rpc('submit_organisation_for_review', { _org: orgId, _withdraw: withdraw });
  if (error) throw new Error(error.message);
  return data as LifecycleStatus;
}

// ---- MSJ-496: admin review queue ----
export interface QueueOrganisation {
  id: string;
  kind: string;
  name: string;
  lifecycle_status: LifecycleStatus;
  status_reason: string | null;
  status_changed_at: string | null;
  published: boolean;
}
export interface OrganisationCheck {
  organisation_id: string;
  kind: string;
  status: 'pending' | 'passed' | 'failed';
  expires_on: string | null;
  note: string | null;
  checked_at: string | null;
}

/** Moves an admin may make from this status (same rule as the database). Back to draft is the partner's own move. */
export const adminMoves = (from: LifecycleStatus): LifecycleStatus[] =>
  LIFECYCLE.filter((to) => to !== from && to !== 'draft' && canMove(from, to, true));
/** Moves that hide the organisation from travellers: the admin gives a reason. */
export const needsReason = (to: LifecycleStatus) => to === 'suspended' || to === 'offboarded';

export async function loadOrganisationQueue(status: LifecycleStatus, limit = 100): Promise<QueueOrganisation[]> {
  ensure();
  const { data, error } = await supabase
    .from('organisations')
    .select('id, kind, name, lifecycle_status, status_reason, status_changed_at, published')
    .eq('lifecycle_status', status)
    .neq('kind', 'client_company')
    .order('status_changed_at', { ascending: true, nullsFirst: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as QueueOrganisation[];
}

export async function loadChecks(orgIds: string[]): Promise<OrganisationCheck[]> {
  ensure();
  if (!orgIds.length) return [];
  const { data, error } = await supabase
    .from('organisation_checks')
    .select('organisation_id, kind, status, expires_on, note, checked_at')
    .in('organisation_id', orgIds);
  if (error) throw new Error(error.message);
  return (data ?? []) as OrganisationCheck[];
}

export async function recordCheck(orgId: string, kind: string, status: 'passed' | 'failed', expiresOn?: string | null, note?: string | null): Promise<void> {
  ensure();
  const { error } = await supabase.rpc('admin_record_check', {
    _org: orgId, _kind: kind, _status: status, _expires_on: expiresOn || null, _note: note?.trim() || null,
  });
  if (error) throw new Error(error.message);
}

export async function setOrganisationStatus(orgId: string, status: LifecycleStatus, reason?: string | null): Promise<LifecycleStatus> {
  ensure();
  const { data, error } = await supabase.rpc('admin_set_organisation_status', { _org: orgId, _status: status, _reason: reason?.trim() || null });
  if (error) throw new Error(error.message);
  return data as LifecycleStatus;
}
