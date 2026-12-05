// MSJ-227: consent screen for OAuth clients (Claude, ChatGPT…) connecting to the read-only MCP server. Supabase Auth
// (OAuth 2.1 server) sends the person here with ?authorization_id=…; they see who asks for what, then approve or deny.
// Served at /oauth/consent (Authentication › OAuth Server › Authorization Path).
import React, { useEffect, useState } from 'react';
import { supabase } from '../../services/supabaseClient';
import { useBizI18n } from '../../services/i18nBusiness';
import { errText } from './ui';

type Details = { authorization_id: string; redirect_uri: string; scope: string; client: { name?: string; client_name?: string } };

export const OAuthConsent: React.FC<{ search?: string; go?: (url: string) => void }> = ({ search = window.location.search, go = (u) => window.location.assign(u) }) => {
  const { t } = useBizI18n();
  const id = new URLSearchParams(search).get('authorization_id');
  const [details, setDetails] = useState<Details | null>(null);
  const [state, setState] = useState<'loading' | 'signin' | 'ready' | 'missing' | 'error'>(id ? 'loading' : 'missing');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { setState('signin'); return; }
      const { data, error: e } = await supabase.auth.oauth.getAuthorizationDetails(id);
      if (e || !data) { setError(e?.message ?? ''); setState('error'); return; }
      if (!('authorization_id' in data)) { go((data as { redirect_url: string }).redirect_url); return; } // consented before
      setDetails(data as unknown as Details); setState('ready');
    })().catch((e) => { setError(errText(e)); setState('error'); });
  }, [id]);

  const decide = async (approve: boolean) => {
    if (!id) return;
    setBusy(true);
    const { data, error: e } = approve ? await supabase.auth.oauth.approveAuthorization(id) : await supabase.auth.oauth.denyAuthorization(id);
    setBusy(false);
    if (e || !data) { setError(e?.message ?? ''); setState('error'); return; }
    go(data.redirect_url);
  };

  const clientName = details?.client.name || details?.client.client_name || t('oauth.unknownClient');
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-4">
      <div className="w-full space-y-5 rounded-3xl bg-white p-6 shadow-xl sm:p-8">
        {state === 'loading' && <p role="status" className="text-slate-600">{t('common.loading')}</p>}
        {state === 'missing' && <p role="alert" className="text-slate-800">{t('oauth.missing')}</p>}
        {state === 'error' && <p role="alert" className="text-red-700">{t('common.error', { msg: error })}</p>}
        {state === 'signin' && (
          <>
            <p className="text-slate-800">{t('oauth.signIn')}</p>
            <a className="btn-primary" href="/" target="_blank" rel="noopener">{t('oauth.signInButton')}</a>
          </>
        )}
        {state === 'ready' && details && (
          <>
            <h1 className="font-serif text-2xl font-bold text-slate-900">{t('oauth.title', { client: clientName })}</h1>
            <p className="text-slate-600">{t('oauth.help')}</p>
            {details.scope.trim() && (
              <div>
                <h2 className="text-sm font-bold text-slate-900">{t('oauth.scopes')}</h2>
                <ul className="mt-1 list-disc ps-5 text-sm text-slate-700">{details.scope.split(' ').filter(Boolean).map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
            )}
            <p className="break-all text-xs text-slate-500">{t('oauth.redirect', { url: details.redirect_uri })}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => decide(false)}>{t('oauth.deny')}</button>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => decide(true)}>{t('oauth.approve')}</button>
            </div>
          </>
        )}
      </div>
    </main>
  );
};
