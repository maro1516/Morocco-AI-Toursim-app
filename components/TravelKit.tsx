// Travel kit: a vaccination tracker and eSIM plans, kept on this device only.
// We give no medical advice and claim no entry requirement: the screen links to official health advice.
import React, { useState } from 'react';
import { Syringe, Smartphone, ShieldCheck, Trash2, ExternalLink, Plus } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { loadKit, saveKit, clearKit, doseStatus, esimStatus, newId, type TravelKit as Kit, type Vaccination, type Esim } from '../services/travelKit';

const OFFICIAL = [
  { label: 'TravelHealthPro (UK NaTHNaC)', href: 'https://travelhealthpro.org.uk/country/154/morocco' },
  { label: 'CDC Travelers’ Health', href: 'https://wwwnc.cdc.gov/travel/destinations/traveler/none/morocco' },
  { label: 'GOV.UK travel advice: health', href: 'https://www.gov.uk/foreign-travel-advice/morocco/health' },
  { label: 'WHO: travel and health', href: 'https://www.who.int/health-topics/travel-and-health' },
];

const input = 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-600';

export const TravelKit: React.FC<{ onShowNotification?: (m: string, type?: 'success' | 'error' | 'info') => void }> = ({ onShowNotification }) => {
  const { t } = useI18n();
  const [kit, setKit] = useState<Kit>(loadKit);
  const update = (next: Kit) => {
    setKit(next);
    if (!saveKit(next)) onShowNotification?.(t('kit.noStorage'), 'info');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-10">
      <header>
        <h1 className="text-3xl md:text-4xl font-serif font-bold text-slate-900">{t('kit.title')}</h1>
        <p className="mt-3 max-w-2xl text-slate-600">{t('kit.intro')}</p>
        <p className="mt-4 inline-flex gap-2 items-start rounded-xl bg-emerald-50 text-emerald-900 text-sm p-3">
          <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />{t('kit.privacy')}
        </p>
      </header>

      <Vaccinations items={kit.vaccinations} onChange={(vaccinations) => update({ ...kit, vaccinations })} />
      <Esims items={kit.esims} onChange={(esims) => update({ ...kit, esims })} />

      {(kit.vaccinations.length > 0 || kit.esims.length > 0) && (
        <button type="button" onClick={() => { clearKit(); setKit({ vaccinations: [], esims: [] }); }} className="text-sm font-bold text-red-700 hover:underline">
          {t('kit.clear')}
        </button>
      )}
    </div>
  );
};

const Vaccinations: React.FC<{ items: Vaccination[]; onChange: (v: Vaccination[]) => void }> = ({ items, onChange }) => {
  const { t } = useI18n();
  const [form, setForm] = useState({ name: '', date: '', nextDue: '', note: '' });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.date) return;
    onChange([...items, { id: newId(), name: form.name.trim(), date: form.date, nextDue: form.nextDue || undefined, note: form.note.trim() || undefined }]);
    setForm({ name: '', date: '', nextDue: '', note: '' });
  };
  const badge = { overdue: 'bg-red-100 text-red-800', soon: 'bg-amber-100 text-amber-900', ok: 'bg-emerald-100 text-emerald-800', none: 'bg-slate-100 text-slate-700' } as const;
  return (
    <section aria-labelledby="kit-vax" className="bg-white rounded-[28px] border border-slate-100 shadow-sm p-6 md:p-8">
      <h2 id="kit-vax" className="text-xl font-bold text-slate-900 flex items-center gap-2"><Syringe className="w-5 h-5 text-red-600" aria-hidden="true" />{t('kit.vax.title')}</h2>
      <p className="mt-2 text-sm text-slate-600">{t('kit.vax.advice')}</p>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {OFFICIAL.map((l) => (
          <li key={l.href}><a href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-red-700 hover:underline">{l.label}<ExternalLink className="w-3 h-3" aria-hidden="true" /></a></li>
        ))}
      </ul>

      {items.length > 0 && (
        <ul className="mt-6 divide-y divide-slate-100 border border-slate-100 rounded-2xl">
          {items.map((v) => {
            const s = doseStatus(v);
            return (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-bold text-slate-900">{v.name}</p>
                  <p className="text-xs text-slate-600">{t('kit.vax.given')} {v.date}{v.nextDue ? ` · ${t('kit.vax.next')} ${v.nextDue}` : ''}{v.note ? ` · ${v.note}` : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold rounded-full px-2 py-1 ${badge[s]}`}>{t(`kit.vax.${s}` as 'kit.vax.ok')}</span>
                  <button type="button" onClick={() => onChange(items.filter((x) => x.id !== v.id))} aria-label={`${t('kit.remove')} ${v.name}`} className="p-2 text-slate-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={add} className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <label className="text-xs font-bold text-slate-700 lg:col-span-2">{t('kit.vax.name')}<input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={80} /></label>
        <label className="text-xs font-bold text-slate-700">{t('kit.vax.date')}<input type="date" className={input} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></label>
        <label className="text-xs font-bold text-slate-700">{t('kit.vax.nextDue')}<input type="date" className={input} value={form.nextDue} min={form.date || undefined} onChange={(e) => setForm({ ...form, nextDue: e.target.value })} /></label>
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-bold"><Plus className="w-4 h-4" aria-hidden="true" />{t('kit.add')}</button>
        <label className="text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-5">{t('kit.vax.note')}<input className={input} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={120} /></label>
      </form>
    </section>
  );
};

const Esims: React.FC<{ items: Esim[]; onChange: (v: Esim[]) => void }> = ({ items, onChange }) => {
  const { t } = useI18n();
  const blank = { provider: '', plan: '', dataGb: '', usedGb: '', start: '', end: '' };
  const [form, setForm] = useState(blank);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const dataGb = Number(form.dataGb), usedGb = Number(form.usedGb || 0);
    if (!form.provider.trim() || !form.start || !form.end || !(dataGb > 0) || form.end < form.start) return;
    onChange([...items, { id: newId(), provider: form.provider.trim(), plan: form.plan.trim(), dataGb, usedGb: Math.max(0, usedGb), start: form.start, end: form.end }]);
    setForm(blank);
  };
  const setUsed = (id: string, usedGb: number) => onChange(items.map((x) => (x.id === id ? { ...x, usedGb: Math.max(0, usedGb) } : x)));
  return (
    <section aria-labelledby="kit-esim" className="bg-white rounded-[28px] border border-slate-100 shadow-sm p-6 md:p-8">
      <h2 id="kit-esim" className="text-xl font-bold text-slate-900 flex items-center gap-2"><Smartphone className="w-5 h-5 text-red-600" aria-hidden="true" />{t('kit.esim.title')}</h2>
      <p className="mt-2 text-sm text-slate-600">{t('kit.esim.intro')}</p>

      {items.length > 0 && (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {items.map((e) => {
            const s = esimStatus(e);
            return (
              <li key={e.id} className="border border-slate-100 rounded-2xl p-4">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{e.provider}{e.plan ? ` · ${e.plan}` : ''}</p>
                    <p className="text-xs text-slate-600">{e.start} → {e.end} · {s.expired ? t('kit.esim.expired') : s.notStarted ? t('kit.esim.notStarted') : `${s.daysLeft} ${t('kit.esim.daysLeft')}`}</p>
                  </div>
                  <button type="button" onClick={() => onChange(items.filter((x) => x.id !== e.id))} aria-label={`${t('kit.remove')} ${e.provider}`} className="p-2 text-slate-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                </div>
                <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={s.usedPct} aria-valuemin={0} aria-valuemax={100} aria-label={t('kit.esim.used')}>
                  <div className={`h-full ${s.low ? 'bg-red-600' : 'bg-emerald-600'}`} style={{ width: `${s.usedPct}%` }} />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-slate-700">{s.leftGb} GB {t('kit.esim.left')} / {e.dataGb} GB</span>
                  <label className="text-xs text-slate-600 inline-flex items-center gap-2">{t('kit.esim.used')}
                    <input type="number" min={0} step={0.1} value={e.usedGb} onChange={(ev) => setUsed(e.id, Number(ev.target.value))} className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm" />
                  </label>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={add} className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <label className="text-xs font-bold text-slate-700">{t('kit.esim.provider')}<input className={input} value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} required maxLength={60} /></label>
        <label className="text-xs font-bold text-slate-700">{t('kit.esim.plan')}<input className={input} value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} maxLength={60} /></label>
        <label className="text-xs font-bold text-slate-700">{t('kit.esim.data')}<input type="number" min={0.1} step={0.1} className={input} value={form.dataGb} onChange={(e) => setForm({ ...form, dataGb: e.target.value })} required /></label>
        <label className="text-xs font-bold text-slate-700">{t('kit.esim.start')}<input type="date" className={input} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} required /></label>
        <label className="text-xs font-bold text-slate-700">{t('kit.esim.end')}<input type="date" className={input} value={form.end} min={form.start || undefined} onChange={(e) => setForm({ ...form, end: e.target.value })} required /></label>
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-bold"><Plus className="w-4 h-4" aria-hidden="true" />{t('kit.add')}</button>
      </form>
    </section>
  );
};
