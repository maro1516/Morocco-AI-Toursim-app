import React, { useEffect, useState } from 'react';
import { useI18n } from '../services/i18n';

interface Row { file: string; usedFor: string[]; filePage: string; author?: string; licence?: string; licenceUrl?: string }

/** /credits: every photo with its author and licence (MSJ-158). The list is written at build time. */
export const CreditsPage: React.FC = () => {
  const { t } = useI18n();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch('/photo-list.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(setRows).catch(() => setFailed(true));
  }, []);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <h1 className="mb-3 font-serif text-3xl font-bold text-slate-900 md:text-4xl">{t('credits.title')}</h1>
      <p className="mb-8 text-slate-600">{t('credits.intro')}</p>
      {failed && <p role="alert" className="text-sm text-red-700">The list could not be loaded. Please try again.</p>}
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white">
        {(rows ?? []).map((r) => (
          <li key={r.file} className="p-4 text-sm">
            <p className="font-semibold text-slate-900">{r.usedFor.join(' · ')}</p>
            <p className="text-slate-600">
              <a href={r.filePage} target="_blank" rel="noopener noreferrer" className="underline break-all">{r.file.replace(/_/g, ' ')}</a>
              {' — '}
              {r.author ? `${r.author}, ${r.licence}` : t('credits.pending')}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
};
