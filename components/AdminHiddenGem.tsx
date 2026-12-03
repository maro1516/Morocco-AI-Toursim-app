import React, { useState } from 'react';
import { useI18n } from '../services/i18n';
import { scheduleGem } from '../services/hiddenGems';

// MSJ-248: admin form to schedule next week's hidden gem. RLS lets only admins write.
const nextMonday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
};

export const AdminHiddenGem: React.FC<{ onNotify?: (m: string, type?: 'success' | 'error') => void }> = ({ onNotify }) => {
  const { t } = useI18n();
  const [f, setF] = useState({ weekStart: nextMonday(), place: '', cityName: '', titleEn: '', bodyEn: '', imageUrl: '', suggestedBy: '', sponsored: false, published: false });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await scheduleGem(f); onNotify?.(t('gem.admin.saved'), 'success'); setF((p) => ({ ...p, place: '', titleEn: '', bodyEn: '', imageUrl: '', suggestedBy: '' })); }
    catch (err) { onNotify?.((err as Error).message, 'error'); }
    finally { setBusy(false); }
  };
  const input = 'w-full min-h-[44px] px-3 rounded-xl border border-slate-300';
  return (
    <section aria-labelledby="admin-gem" className="rounded-2xl bg-white border border-slate-200 p-5">
      <h3 id="admin-gem" className="text-lg font-bold text-slate-900">{t('gem.admin.title')}</h3>
      <p className="text-sm text-slate-600 mb-3">{t('gem.admin.intro')}</p>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Week starting<input type="date" required value={f.weekStart} onChange={set('weekStart')} className={input} /></label>
        <label className="text-sm font-semibold">Place<input required maxLength={120} value={f.place} onChange={set('place')} className={input} /></label>
        <label className="text-sm font-semibold">City (optional)<input maxLength={120} value={f.cityName} onChange={set('cityName')} className={input} /></label>
        <label className="text-sm font-semibold">Title (English)<input required maxLength={120} value={f.titleEn} onChange={set('titleEn')} className={input} /></label>
        <label className="text-sm font-semibold sm:col-span-2">Why it is special (English, 20-700 characters)<textarea required minLength={20} maxLength={700} rows={3} value={f.bodyEn} onChange={set('bodyEn')} className={`${input} py-2`} /></label>
        <label className="text-sm font-semibold">Photo URL (https, optional)<input type="url" pattern="https://.*" value={f.imageUrl} onChange={set('imageUrl')} className={input} /></label>
        <label className="text-sm font-semibold">Suggested by (partner, optional)<input maxLength={120} value={f.suggestedBy} onChange={set('suggestedBy')} className={input} /></label>
        <label className="text-sm font-semibold flex items-center gap-2 min-h-[44px]"><input type="checkbox" checked={f.sponsored} onChange={set('sponsored')} /> Paid placement (shows "Sponsored")</label>
        <label className="text-sm font-semibold flex items-center gap-2 min-h-[44px]"><input type="checkbox" checked={f.published} onChange={set('published')} /> Published</label>
        <button type="submit" disabled={busy} className="sm:col-span-2 min-h-[44px] rounded-xl bg-gold text-white font-bold disabled:opacity-60">Schedule</button>
      </form>
    </section>
  );
};
