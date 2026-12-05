# Two-step sign-in: set-up and recovery (MSJ-226)

## How it works
- Anyone can add an authenticator app under **Company tools › Sign-in security** (Supabase Auth TOTP factor).
- After a password sign-in, an account with a confirmed device is asked for its 6-digit code (`MfaChallenge`).
- Migration 046: when `private.security_settings.mfa_required_for_privileged` is on, `private.is_admin()`,
  `private.is_super_admin()` and `private.is_company_role(..., 'finance_manager')` are false for a session without
  the second factor (JWT claim `aal` ≠ `aal2`). Every RLS policy and RPC that uses them is gated at once.
  Ordinary traveller and employee rights are not affected. Jobs without a signed-in user (cron) are not gated.

## Switching it on (owner, once)
1. Sign in as m.chaabani@enim.ac.ma, open Sign-in security, set up **two** devices (phone + password manager).
2. Sign out, sign in again and enter the code (the session is now `aal2`).
3. Press **Require it**. The database refuses this from a session without the second factor, so you cannot lock
   yourself out by switching it on. Finance managers then need their own device before finance actions work.
4. Supabase dashboard › Authentication › Multi-Factor: keep TOTP enabled (it is on by default).

## Lost device
- Another confirmed device: sign in with it, remove the lost one, add a new one.
- No device left (admin): Supabase dashboard (owner account, protected by its own 2FA) › Authentication › Users › the
  user › delete the MFA factor. Or, in the SQL editor, switch enforcement off:
  `update private.security_settings set enabled = false where key = 'mfa_required_for_privileged';`
  Log it in Jira and switch it back on after re-enrolling.
- Supabase Auth does not issue recovery codes, so the second device is the recovery path.

## Passkeys
Checked 2026-12-05 in the Supabase docs: Auth offers TOTP and phone second factors, not passkeys / WebAuthn sign-in.
Options when needed: wait for Supabase support, or add WebAuthn via a third-party identity provider (SSO). Re-check
each quarter; no code change is needed for TOTP users when passkeys arrive.
