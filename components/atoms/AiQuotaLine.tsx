import React, { useEffect, useState } from 'react';
import { AI_LIMIT_PER_HOUR, getAiStatus, onAiCall } from '../../services/aiClient';
import { supabase } from '../../services/supabaseClient';
import { useI18n } from '../../services/i18n';

/** AI questions the signed-in user has asked in the last hour (RLS returns only their rows). */
export async function aiCallsLastHour(): Promise<number | null> {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count, error } = await supabase.from('ai_usage').select('id', { count: 'exact', head: true }).gte('created_at', since);
  return error ? null : count ?? 0;
}

/**
 * "12 of 60 AI questions left this hour". Shown only once the AI has answered in this
 * session, so nobody sees a quota for a feature that is switched off.
 */
export const AiQuotaLine: React.FC<{ signedIn: boolean }> = ({ signedIn }) => {
  const { t } = useI18n();
  const [status, setStatus] = useState(getAiStatus());
  const [used, setUsed] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      setStatus(getAiStatus());
      if (signedIn) void aiCallsLastHour().then((n) => { if (alive) setUsed(n); });
    };
    refresh();
    const off = onAiCall(refresh);
    return () => { alive = false; off(); };
  }, [signedIn]);

  if (status !== 'on') return null;
  if (!signedIn) {
    return <p className="mt-2 text-[11px] text-slate-400">{t('ai.quotaGuest', { guest: String(AI_LIMIT_PER_HOUR.guest), user: String(AI_LIMIT_PER_HOUR.user) })}</p>;
  }
  if (used === null) return null;
  const left = Math.max(0, AI_LIMIT_PER_HOUR.user - used);
  return (
    <p className={`mt-2 text-[11px] ${left <= 5 ? 'font-semibold text-amber-600' : 'text-slate-400'}`}>
      {t('ai.quotaLeft', { left: String(left), limit: String(AI_LIMIT_PER_HOUR.user) })}
    </p>
  );
};
