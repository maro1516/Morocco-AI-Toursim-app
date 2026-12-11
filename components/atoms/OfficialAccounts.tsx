import React from 'react';
import { useI18n } from '../../services/i18n';
import { OFFICIAL_ACCOUNTS, type OfficialAccount } from '../../config/social';

// MSJ-203: links to our official social accounts. Renders NOTHING while data/social.json has no accounts
// (the owner has not given the handles yet); add entries there and the footer and profile show them.
export const OfficialAccounts: React.FC<{ accounts?: OfficialAccount[]; className?: string }> = ({ accounts = OFFICIAL_ACCOUNTS, className }) => {
  const { t } = useI18n();
  if (!accounts.length) return null;
  return (
    <nav aria-label={t('social.follow')} className={className} data-official-accounts>
      <p className="font-bold text-slate-900 mb-1">{t('social.follow')}</p>
      <ul className="flex flex-wrap gap-x-4">
        {accounts.map((a) => (
          <li key={a.url}>
            <a href={a.url} target="_blank" rel="noopener noreferrer me" className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{a.network}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
};
