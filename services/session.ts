// Auth session store: the single source of truth for "who is signed in".
// Components read it through hooks/useAuth; services through getCurrentUser().
import type { Session } from '@supabase/supabase-js';
import { supabase, unwrap, getAuthProviders } from './supabaseClient';
import { TravellerProfile, User, UserRole } from '../types';
import { loadMyPermissions, mySupportTeam } from './iam';
import { track } from './telemetry';

// Sign-ins that leave the site and come back (Google, email magic link) are counted when the session
// arrives, not when the button is pressed. The method is remembered for an hour in this browser.
export type RedirectSignInMethod = 'google' | 'magic_link';
const PENDING_SIGNIN_KEY = 'mat_pending_signin';
const PENDING_MAX_AGE_MS = 60 * 60 * 1000;

/** Call just before sending the visitor to Google or e-mailing a sign-in link. */
export function markPendingSignIn(method: RedirectSignInMethod) {
  try { localStorage.setItem(PENDING_SIGNIN_KEY, JSON.stringify({ method, at: Date.now() })); } catch { /* storage blocked */ }
}

/** Returns and clears the pending redirect sign-in method, if any and still fresh. */
export function takePendingSignIn(): RedirectSignInMethod | null {
  try {
    const raw = localStorage.getItem(PENDING_SIGNIN_KEY);
    if (!raw) return null;
    localStorage.removeItem(PENDING_SIGNIN_KEY);
    const { method, at } = JSON.parse(raw) as { method?: string; at?: number };
    const fresh = typeof at === 'number' && Date.now() - at < PENDING_MAX_AGE_MS;
    return fresh && (method === 'google' || method === 'magic_link') ? method : null;
  } catch {
    return null;
  }
}

type Listener = (user: User | null) => void;

// Highest privilege first: decides the default view after sign-in.
const ROLE_PRIORITY: UserRole[] = [
  'super_admin', 'admin', 'agency_manager', 'finance_manager', 'travel_manager', 'hotel_manager',
  'chauffeur', 'trip_planner', 'artisan', 'editor', 'employee', 'viewer', 'user',
];

let currentUser: User | null = null;
let ready = false;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => l(currentUser));
}

const PROFILE_COLUMNS =
  'id,email,name,avatar_url,favorites,company_id,home_country,bio,travel_style,interests,preferred_language,budget_level,travel_party,trip_reason,created_at';

async function loadUser(session: Session | null): Promise<User | null> {
  if (!session) return null;
  const uid = session.user.id;
  const [profile, roles, permissions, supportTeam] = await Promise.all([
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', uid).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', uid),
    loadMyPermissions(),
    mySupportTeam(uid), // MSJ-332: undefined when not an agent or before migration 033
  ]);
  const p = profile.data;
  const owned = ((roles.data ?? []) as { role: UserRole }[]).map((r) => r.role);
  const sorted = ROLE_PRIORITY.filter((r) => owned.includes(r));
  const isSuperAdmin = owned.includes('super_admin');
  // A super admin uses every admin screen; the extra right (granting admin) lives in the database.
  const primary: UserRole = isSuperAdmin ? 'admin' : sorted[0] ?? 'user';
  return {
    id: uid,
    email: p?.email ?? session.user.email ?? '',
    name: p?.name || session.user.email?.split('@')[0] || 'Traveller',
    avatar: p?.avatar_url ?? undefined,
    favorites: p?.favorites ?? [],
    companyId: p?.company_id ?? undefined,
    profile: {
      homeCountry: p?.home_country ?? undefined,
      bio: p?.bio ?? undefined,
      travelStyle: p?.travel_style ?? undefined,
      interests: p?.interests ?? [],
      preferredLanguage: p?.preferred_language ?? 'en',
      budgetLevel: p?.budget_level ?? undefined,
      travelParty: p?.travel_party ?? undefined,
      tripReason: p?.trip_reason ?? undefined,
      memberSince: p?.created_at ?? undefined,
    },
    role: primary,
    roles: sorted.length ? sorted : ['user'],
    isSuperAdmin,
    permissions,
    ...(supportTeam ? { supportTeam } : {}),
  };
}

async function apply(session: Session | null) {
  try {
    currentUser = await loadUser(session);
  } catch (err) {
    console.error('Could not load the signed-in profile', err);
    currentUser = null;
  }
  ready = true;
  emit();
}

let initialised = false;
export function initSession() {
  if (initialised) return;
  initialised = true;
  supabase.auth.getSession().then(({ data }) => apply(data.session));
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) {
      const method = takePendingSignIn();
      if (method) track('sign_in', { method });
    }
    // Defer: Supabase forbids awaiting other calls inside this callback.
    setTimeout(() => apply(session), 0);
  });
}

export const getCurrentUser = () => currentUser;
export const isSessionReady = () => ready;

export function subscribeSession(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Re-reads the profile, e.g. after favourites change. */
export async function refreshSession() {
  const { data } = await supabase.auth.getSession();
  await apply(data.session);
}

export async function signIn(email: string, password: string) {
  unwrap(await supabase.auth.signInWithPassword({ email, password }), 'Sign-in failed');
}

/** Returns true when the account still needs email confirmation. */
export async function signUp(email: string, password: string, name: string): Promise<boolean> {
  const data = unwrap(
    await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name }, emailRedirectTo: window.location.origin },
    }),
    'Sign-up failed',
  );
  return !data.session;
}

/** True only when Google sign-in is enabled in Supabase Auth (MSJ-135). */
export async function isGoogleSignInEnabled(): Promise<boolean> {
  return Boolean((await getAuthProviders()).google);
}

export async function signInWithGoogle() {
  markPendingSignIn('google');
  unwrap(
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } }),
    'Google sign-in is not available yet',
  );
}

/** Emails a password-reset link that brings the user back to the site. */
export async function requestPasswordReset(email: string) {
  unwrap(await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }), 'Could not send the reset email');
}

export async function updatePassword(password: string) {
  unwrap(await supabase.auth.updateUser({ password }), 'Could not change the password');
}

/** Calls `cb` when the user arrives from a password-reset link. */
export function onPasswordRecovery(cb: () => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') cb(); });
  return () => data.subscription.unsubscribe();
}

/** Saves the signed-in traveller's own profile and refreshes the session user. */
export async function updateProfile(patch: { name: string } & Omit<TravellerProfile, 'memberSince'>) {
  const user = getCurrentUser();
  if (!user) throw new Error('Please sign in first');
  const clean = (v?: string) => (v && v.trim() ? v.trim() : null);
  unwrap(
    await supabase.from('profiles').update({
      name: patch.name.trim().slice(0, 120),
      home_country: clean(patch.homeCountry),
      bio: clean(patch.bio),
      travel_style: patch.travelStyle ?? null,
      interests: patch.interests.slice(0, 10),
      preferred_language: patch.preferredLanguage,
      budget_level: patch.budgetLevel ?? null,
      travel_party: patch.travelParty ?? null,
      trip_reason: patch.tripReason ?? null,
    }).eq('id', user.id).select('id').single(),
    'Could not save your profile',
  );
  await refreshSession();
}

/** Uploads a profile picture (JPEG, PNG or WebP, max 2 MB) to your own folder and uses it (MSJ-18). */
export async function uploadAvatar(file: File) {
  const user = getCurrentUser();
  if (!user) throw new Error('Please sign in first');
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.');
  if (file.size > 2 * 1024 * 1024) throw new Error('The picture is too large (max 2 MB).');
  const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
  const path = `${user.id}/avatar-${Date.now()}.${ext}`;
  unwrap(await supabase.storage.from('avatars').upload(path, file, { contentType: file.type, upsert: false }), 'Could not upload the picture');
  const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  unwrap(await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id).select('id').single(), 'Could not save the picture');
  // Remove older pictures so only the current one is kept.
  const { data: old } = await supabase.storage.from('avatars').list(user.id, { limit: 100 });
  const stale = (old ?? []).map((f) => `${user.id}/${f.name}`).filter((p) => p !== path);
  if (stale.length) await supabase.storage.from('avatars').remove(stale);
  await refreshSession();
}

/** Removes the profile picture; the initials are shown again. */
export async function removeAvatar() {
  const user = getCurrentUser();
  if (!user) throw new Error('Please sign in first');
  unwrap(await supabase.from('profiles').update({ avatar_url: null }).eq('id', user.id).select('id').single(), 'Could not remove the picture');
  const { data: old } = await supabase.storage.from('avatars').list(user.id, { limit: 100 });
  if (old?.length) await supabase.storage.from('avatars').remove(old.map((f) => `${user.id}/${f.name}`));
  await refreshSession();
}

export async function signOut() {
  await supabase.auth.signOut();
}
