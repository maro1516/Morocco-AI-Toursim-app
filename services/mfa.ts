// MSJ-226: two-factor sign-in with an authenticator app (TOTP) through Supabase Auth. The database enforces it for
// admin and finance rights once switched on (migration 046); these helpers drive enrolment and the sign-in challenge.
import { supabase } from './supabaseClient';
import { isDemo, DemoWriteBlocked } from './demo';

export interface Factor { id: string; name: string; status: 'verified' | 'unverified'; createdAt: string }
export interface Enrolment { factorId: string; qrCode: string; secret: string }
export interface MfaStatus { required: boolean; aal2: boolean; privileged: boolean }

const fail = (e: { message: string } | null, what: string) => { if (e) throw new Error(`${what}: ${e.message}`); };

/** A 6-digit code, spaces allowed while typing ("123 456"). */
export const cleanCode = (s: string) => s.replace(/\s/g, '');
export const codeLooksValid = (s: string) => /^\d{6}$/.test(cleanCode(s));

export const mfa = {
  async factors(): Promise<Factor[]> {
    const { data, error } = await supabase.auth.mfa.listFactors();
    fail(error, 'Loading your second factors');
    return (data?.all ?? []).filter((f) => f.factor_type === 'totp')
      .map((f) => ({ id: f.id, name: f.friendly_name || 'Authenticator', status: f.status as Factor['status'], createdAt: f.created_at }));
  },
  async level(): Promise<{ current: string | null; next: string | null }> {
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    fail(error, 'Checking your sign-in level');
    return { current: data?.currentLevel ?? null, next: data?.nextLevel ?? null };
  },
  async enroll(name: string): Promise<Enrolment> {
    if (isDemo()) throw new DemoWriteBlocked();
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: name.trim() || 'Authenticator' });
    fail(error, 'Starting set-up');
    return { factorId: data!.id, qrCode: data!.totp.qr_code, secret: data!.totp.secret };
  },
  /** Challenge + verify in one step (enrolment confirmation and sign-in). Refreshes the session to aal2. */
  async verify(factorId: string, code: string): Promise<void> {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: cleanCode(code) });
    fail(error, 'Checking the code');
    await supabase.auth.refreshSession();
  },
  async remove(factorId: string): Promise<void> {
    if (isDemo()) throw new DemoWriteBlocked();
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    fail(error, 'Removing the factor');
    await supabase.auth.refreshSession();
  },
  async status(): Promise<MfaStatus> {
    const { data, error } = await supabase.rpc('mfa_status');
    if (error) return { required: false, aal2: false, privileged: false }; // before migration 046: nothing enforced
    return { required: Boolean(data?.required), aal2: Boolean(data?.aal2), privileged: Boolean(data?.privileged) };
  },
  async setEnforcement(on: boolean): Promise<void> {
    if (isDemo()) throw new DemoWriteBlocked();
    const { error } = await supabase.rpc('set_mfa_enforcement', { _on: on });
    fail(error, 'Saving');
  },
};
