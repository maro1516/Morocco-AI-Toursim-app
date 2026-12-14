// business.moroccoaitour.com is a separate product (owner's ask 2026-12-14): a short footer with the legal pages,
// none of the traveller links of components/Footer.tsx.
import React from 'react';
import { useI18n } from '../../services/i18n';
import { BRAND } from '../../services/brand';

export const BusinessFooter: React.FC<{ setActiveTab: (tab: 'privacy' | 'terms') => void }> = ({ setActiveTab }) => {
  const { t } = useI18n();
  const open = (tab: 'privacy' | 'terms') => (e: React.MouseEvent) => { e.preventDefault(); setActiveTab(tab); };
  return (
    <footer className="mt-24 border-t border-slate-200 bg-white/70" data-testid="business-footer">
      <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col md:flex-row gap-4 justify-between items-start md:items-center text-sm text-slate-600">
        <p>{`© ${new Date().getFullYear()} ${BRAND}`} · {t('nav.groupBusiness')}</p>
        <nav aria-label={t('nav.groupBusiness')} className="flex gap-4">
          <a href="/privacy" onClick={open('privacy')} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.privacy')}</a>
          <a href="/terms" onClick={open('terms')} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.terms')}</a>
        </nav>
      </div>
    </footer>
  );
};
