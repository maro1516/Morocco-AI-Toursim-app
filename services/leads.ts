// MSJ-332: contact form and leads inbox on top of migration 033 (support_leads).
// Every rule (routing, SLA, state machine, who may act, abuse limit) lives in Postgres; this file only
// calls the RPCs and reads the rows RLS lets the signed-in person see. Writes go through the RPCs,
// except support_agents, which the migration lets admins write directly (policy support_agents_write).
import { supabase } from './supabaseClient';
import templates from '../data/contact-templates.json';
import type { Lang } from './i18n';

export type LeadSender = 'partner' | 'b2b' | 'tourist' | 'data_request' | 'other';
export type LeadTeam = 'commercial' | 'guide' | 'privacy' | 'founder';
export type LeadState = 'new' | 'assigned' | 'contacted' | 'qualified' | 'booked' | 'lost';
export type LeadChannel = 'form' | 'email' | 'whatsapp' | 'phone' | 'in_person';
export type ContactKind = 'inbound' | 'outbound' | 'note';
export type AgentTeam = 'commercial' | 'guide';

export const LEAD_TEAMS: LeadTeam[] = ['commercial', 'guide', 'privacy', 'founder'];
export const LEAD_STATES: LeadState[] = ['new', 'assigned', 'contacted', 'qualified', 'booked', 'lost'];
export const OPEN_STATES: LeadState[] = ['new', 'assigned', 'contacted', 'qualified'];
export const STAFF_CHANNELS: LeadChannel[] = ['email', 'whatsapp', 'phone', 'in_person'];

/** The three choices of the public form, and the sender type each one is stored as. */
export type FormSenderChoice = 'traveller' | 'business' | 'data';
export const FORM_SENDER: Record<FormSenderChoice, LeadSender> = { traveller: 'tourist', business: 'b2b', data: 'data_request' };

export interface Lead {
  id: string;
  sender: LeadSender;
  channel: LeadChannel;
  team: LeadTeam;
  state: LeadState;
  ownerId: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  message: string;
  locale: string | null;
  slaDueAt: string;
  firstResponseAt: string | null;
  lostReason: string | null;
  createdAt: string;
}

export interface LeadContact {
  id: number;
  kind: ContactKind | 'state';
  channel: LeadChannel | null;
  summary: string;
  templateKey: string | null;
  byUser: string | null;
  createdAt: string;
}

export interface SupportAgent { userId: string; team: AgentTeam; active: boolean; addedAt: string }

export { isSupportStaff } from './iam';

// ---------- Errors ----------
export type LeadErrorCode = 'rateLimited' | 'contactNeeded' | 'invalid' | 'forbidden' | 'unavailable' | 'failed';

export class LeadError extends Error {
  constructor(public code: LeadErrorCode, message: string) { super(message); this.name = 'LeadError'; }
}

/** Maps a PostgREST error to what the UI can say. The database message stays in `message` for staff screens. */
export function leadError(err: { message?: string; code?: string } | null | undefined): LeadError {
  const msg = err?.message ?? '';
  const code = err?.code ?? '';
  if (/too many messages/i.test(msg)) return new LeadError('rateLimited', msg);
  if (/give an email or a phone/i.test(msg)) return new LeadError('contactNeeded', msg);
  if (code === 'PGRST202' || code === '42883' || code === '42P01' || code === 'PGRST205' || /could not find the function|does not exist/i.test(msg)) {
    return new LeadError('unavailable', msg);
  }
  if (code === '23514' || code === '22023' || code === '22P02' || /violates check constraint|invalid input/i.test(msg)) return new LeadError('invalid', msg);
  if (code === '42501' || code === 'P0002') return new LeadError('forbidden', msg);
  return new LeadError('failed', msg || 'Unknown error');
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw leadError(error);
  return data as T;
}

// ---------- Public intake ----------
export interface LeadSubmission {
  sender: FormSenderChoice;
  message: string;
  email?: string;
  phone?: string;
  name?: string;
  lang: Lang;
  path?: string;
}

/** The arguments submit_lead receives for a form submission (exported for tests). */
export function submitArgs(s: LeadSubmission) {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : null);
  return {
    p_sender: FORM_SENDER[s.sender],
    p_message: s.message.trim(),
    p_email: clean(s.email),
    p_phone: clean(s.phone),
    p_name: clean(s.name),
    // The leads table accepts en, fr and ar; Spanish readers are answered in English.
    p_locale: s.lang === 'es' ? null : s.lang,
    p_path: s.path ? s.path.slice(0, 200) : null,
  };
}

/** Sends the contact form. Throws LeadError (rateLimited when the database's abuse limit is hit). */
export function submitLead(s: LeadSubmission): Promise<string> {
  return rpc<string>('submit_lead', submitArgs(s));
}

// ---------- Inbox ----------
const LEAD_COLUMNS = 'id,sender,channel,team,state,owner_id,name,email,phone,message,locale,sla_due_at,first_response_at,lost_reason,created_at';

type LeadRow = {
  id: string; sender: LeadSender; channel: LeadChannel; team: LeadTeam; state: LeadState; owner_id: string | null;
  name: string | null; email: string | null; phone: string | null; message: string; locale: string | null;
  sla_due_at: string; first_response_at: string | null; lost_reason: string | null; created_at: string;
};

const toLead = (r: LeadRow): Lead => ({
  id: r.id, sender: r.sender, channel: r.channel, team: r.team, state: r.state, ownerId: r.owner_id,
  name: r.name, email: r.email, phone: r.phone, message: r.message, locale: r.locale,
  slaDueAt: r.sla_due_at, firstResponseAt: r.first_response_at, lostReason: r.lost_reason, createdAt: r.created_at,
});

/** Leads the signed-in person may see (RLS), most urgent first. */
export async function listLeads(): Promise<Lead[]> {
  const { data, error } = await supabase.from('leads').select(LEAD_COLUMNS).order('sla_due_at', { ascending: true }).limit(500);
  if (error) throw leadError(error);
  return ((data ?? []) as LeadRow[]).map(toLead);
}

/** Open leads past their SLA with no reply, keyed by lead id → hours late (lead_sla_breaches()). */
export async function slaBreaches(): Promise<Map<string, number>> {
  const rows = await rpc<{ lead_id: string; hours_late: number | string }[] | null>('lead_sla_breaches');
  return new Map((rows ?? []).map((r) => [r.lead_id, Number(r.hours_late)]));
}

export async function leadContacts(leadId: string): Promise<LeadContact[]> {
  const { data, error } = await supabase.from('lead_contacts')
    .select('id,kind,channel,summary,template_key,by_user,created_at').eq('lead_id', leadId).order('created_at', { ascending: true });
  if (error) throw leadError(error);
  return ((data ?? []) as { id: number; kind: LeadContact['kind']; channel: LeadChannel | null; summary: string; template_key: string | null; by_user: string | null; created_at: string }[])
    .map((r) => ({ id: r.id, kind: r.kind, channel: r.channel, summary: r.summary, templateKey: r.template_key, byUser: r.by_user, createdAt: r.created_at }));
}

export function assignLead(leadId: string, ownerId: string, team?: LeadTeam): Promise<LeadState> {
  return rpc<LeadState>('assign_lead', { p_lead: leadId, p_owner: ownerId, p_team: team ?? null });
}

export function logLeadContact(leadId: string, kind: ContactKind, summary: string, channel: LeadChannel | null, templateKey: string | null): Promise<LeadState> {
  return rpc<LeadState>('log_lead_contact', { p_lead: leadId, p_kind: kind, p_summary: summary.trim(), p_channel: channel, p_template: templateKey });
}

export function moveLead(leadId: string, state: 'qualified' | 'booked' | 'lost', lostReason?: string): Promise<LeadState> {
  return rpc<LeadState>('move_lead', { p_lead: leadId, p_state: state, p_lost_reason: state === 'lost' ? (lostReason ?? '').trim() : null, p_booking: null });
}

/** What the owner (or an admin) can do next. The database checks again; this only decides which buttons to draw. */
export function nextMoves(state: LeadState): ('qualified' | 'booked' | 'lost')[] {
  if (state === 'contacted') return ['qualified', 'lost'];
  if (state === 'qualified') return ['booked', 'lost'];
  if (state === 'new' || state === 'assigned') return ['lost'];
  return [];
}

// ---------- Templates (data/contact-templates.json, MSJ-323) ----------
type Template = { state: string; en: { subject: string; body: string }; fr: { subject: string; body: string } };
const TEMPLATES = Object.entries(templates).filter(([k]) => !k.startsWith('_')) as [string, Template][];

/** Template keys a lead of this team can use (keys start with the team name). */
export function templatesFor(team: LeadTeam): string[] {
  return TEMPLATES.map(([k]) => k).filter((k) => k.startsWith(`${team}.`));
}

/** Subject and body of a template with {name}, {agent} and {ref} filled. French when asked, English otherwise. */
export function fillTemplate(key: string, lang: string | null | undefined, vars: { name?: string | null; agent?: string; ref: string }) {
  const t = TEMPLATES.find(([k]) => k === key)?.[1];
  if (!t) return null;
  const copy = lang === 'fr' ? t.fr : t.en;
  const fill = (s: string) => s.replace(/\{(name|agent|ref)\}/g, (_, k: 'name' | 'agent' | 'ref') => (vars[k] ?? '') || '');
  return { subject: fill(copy.subject), body: fill(copy.body) };
}

// ---------- Support agents (admins) ----------
export async function listAgents(): Promise<SupportAgent[]> {
  const { data, error } = await supabase.from('support_agents').select('user_id,team,active,added_at').order('added_at', { ascending: true });
  if (error) throw leadError(error);
  return ((data ?? []) as { user_id: string; team: AgentTeam; active: boolean; added_at: string }[])
    .map((r) => ({ userId: r.user_id, team: r.team, active: r.active, addedAt: r.added_at }));
}

/** Adds an agent, or moves an existing one to this team and makes them active again. */
export async function addAgent(userId: string, team: AgentTeam): Promise<void> {
  const { error } = await supabase.from('support_agents').upsert({ user_id: userId, team, active: true }, { onConflict: 'user_id' });
  if (error) throw leadError(error);
}

export async function removeAgent(userId: string): Promise<void> {
  const { error } = await supabase.from('support_agents').delete().eq('user_id', userId);
  if (error) throw leadError(error);
}
