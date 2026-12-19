// Feature matrix: which screen is switched on in which environment, and which permission opens it.
// One place to organise features across environments (ADR-013, docs/ENVIRONMENTS.md).
//
// How a feature moves: new work starts in ['development', 'preprod']. Once it is checked on
// pp.moroccoaitour.com, a PR adds 'production' and goes preprod -> master like any change.
// `permission` is checked against the IAM map in the database (public.my_permissions()).
// A screen not listed here follows the role rules in services/navigation.ts and is on everywhere.

import { APP_ENV, type AppEnv } from './environment';
import type { Permission } from '../services/iam';

export interface Feature {
  id: string;          // screen id (tab) or admin-console tab
  label: string;
  envs: AppEnv[];
  permission?: Permission;
  note?: string;
}

const ALL: AppEnv[] = ['development', 'preprod', 'production'];

export const FEATURES: Feature[] = [
  { id: 'youth', label: 'Youth section (working name, MSJ-336)', envs: ['development', 'preprod', 'production'], note: 'One-sprint growth experiment: add \'production\' only after the preprod check and MSJ-338 (name)' },
  { id: 'plan', label: 'Business plan & specification', envs: ALL, permission: 'business_plan.read', note: 'Content served from the database (internal_documents)' },
  { id: 'profiles', label: 'View as another role', envs: ALL, permission: 'view_as.use' },
  { id: 'eco', label: 'Eco-tourism (sample data)', envs: ALL, permission: 'preview.features' },
  { id: 'carbon', label: 'Carbon offset (sample data)', envs: ALL, permission: 'preview.features' },
  { id: 'audit', label: 'Audit page', envs: ALL, permission: 'admin.audit' },
  // MSJ-495: reads my_organisations() and domain_events (migration 20261212000100). Add 'production' once that migration is applied there.
  { id: 'partner', label: 'Partner space (lifecycle, checks, recent activity)', envs: ['development', 'preprod'], note: 'Needs migration 20261212000100 in the target database' },
  { id: 'admin.iam', label: 'Admin console: IAM & environments', envs: ALL, permission: 'iam.read' },
  // MSJ-332: need migration 033 (applied in preprod only). Add 'production' once the owner applies it there.
  { id: 'contact_form', label: 'Contact form on /faq and in the help chat (submit_lead)', envs: ['development', 'preprod'], note: 'Needs migration 033' },
  { id: 'leads', label: 'Leads inbox (admins and support agents)', envs: ['development', 'preprod'], note: 'Needs migration 033; who sees which lead is RLS' },
  { id: 'admin.agents', label: 'Admin console: support agents', envs: ['development', 'preprod'], permission: 'support.manage', note: 'Needs migration 033' },
  // MSJ-108: off in every environment. Legal blocker in Morocco (docs/runbooks/crypto-payments.md); the server is also
  // off until CRYPTO_PAYMENTS_ENABLED=true. To test on preprod: envs ['development', 'preprod'] + the secrets.
  { id: 'crypto_payments', label: 'Crypto payments (CoinGate hosted checkout)', envs: [], note: 'Off: Office des Changes 2017 + law 42-25 not adopted (2026-12). Switch on only after legal advice.' },
];

export function featureFor(id: string): Feature | undefined {
  return FEATURES.find((f) => f.id === id);
}

/** True when the feature is on in this environment (or not managed by the matrix). */
export function featureOn(id: string, env: AppEnv = APP_ENV): boolean {
  const f = featureFor(id);
  return !f || f.envs.includes(env);
}

/** On in this environment AND allowed by the account's permissions. */
export function featureAllowed(id: string, permissions: readonly string[], env: AppEnv = APP_ENV): boolean {
  const f = featureFor(id);
  if (!f) return true;
  return f.envs.includes(env) && (!f.permission || permissions.includes(f.permission));
}
