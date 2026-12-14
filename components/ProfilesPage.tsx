import React from 'react';
import { BookOpen, Briefcase, Building2, Calculator, Car, Compass, Eye, FileText, Hotel, Map as MapIcon, ShieldCheck, Store, type LucideIcon } from 'lucide-react';
import { useI18n, aiKey, type Key } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';
import type { UserRole } from '../types';

interface Profile { role: UserRole; icon: LucideIcon; title: Key; text: Key; start: string }

/** The profiles a visitor can try, each with the screen it opens on. */
export const DEMO_PROFILES: Profile[] = [
  { role: 'user', icon: Compass, title: 'profiles.user', text: 'profiles.user.text', start: 'home' },
  { role: 'employee', icon: Briefcase, title: 'profiles.employee', text: 'profiles.employee.text', start: 'spend' },
  { role: 'finance_manager', icon: Calculator, title: 'profiles.finance', text: 'profiles.finance.text', start: 'vat' },
  { role: 'travel_manager', icon: FileText, title: 'profiles.travel', text: 'profiles.travel.text', start: 'policy' },
  { role: 'artisan', icon: Store, title: 'profiles.artisan', text: 'profiles.artisan.text', start: 'bazaar' },
  { role: 'admin', icon: ShieldCheck, title: 'profiles.admin', text: 'profiles.admin.text', start: 'plan' },
];

/** "View as a profile": pick a kind of user and see the app as they would. */
/** Extra roles only an admin can view as, so every role of the app can be checked. */
export const ADMIN_ONLY_PROFILES: Profile[] = [
  { role: 'hotel_manager', icon: Hotel, title: 'profiles.hotel', text: 'profiles.hotel.text', start: 'admin' },
  { role: 'trip_planner', icon: MapIcon, title: 'profiles.planner', text: 'profiles.planner.text', start: 'admin' },
  { role: 'agency_manager', icon: Building2, title: 'profiles.agency', text: 'profiles.agency.text', start: 'admin' },
  { role: 'chauffeur', icon: Car, title: 'profiles.chauffeur', text: 'profiles.chauffeur.text', start: 'admin' },
  { role: 'editor', icon: BookOpen, title: 'profiles.editor', text: 'profiles.editor.text', start: 'home' },
  { role: 'viewer', icon: Eye, title: 'profiles.viewer', text: 'profiles.viewer.text', start: 'home' },
];

export const ProfilesPage: React.FC<{ activeRole: UserRole; onPick: (role: UserRole, start: string) => void; isAdmin?: boolean }> = ({ activeRole, onPick, isAdmin }) => {
  const { t } = useI18n();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-deep flex items-center gap-2"><Eye className="w-4 h-4" aria-hidden="true" />{t('profiles.kicker')}</p>
      <h1 className="mt-2 text-3xl md:text-4xl font-serif font-bold text-slate-900">{t('profiles.title')}</h1>
      <p className="mt-3 max-w-2xl text-slate-600">{t('profiles.intro')}</p>
      <ProfileGrid items={DEMO_PROFILES} activeRole={activeRole} onPick={onPick} />
      {isAdmin && (
        <section className="mt-12" aria-labelledby="all-roles">
          <h2 id="all-roles" className="text-xl font-bold text-slate-900">{t('profiles.allRoles')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('profiles.allRoles.text')}</p>
          <ProfileGrid items={ADMIN_ONLY_PROFILES} activeRole={activeRole} onPick={onPick} />
        </section>
      )}
      <p className="mt-8 rounded-2xl bg-slate-50 border border-slate-100 p-4 text-sm text-slate-600">{t('profiles.note')}</p>
    </div>
  );
};

const ProfileGrid: React.FC<{ items: Profile[]; activeRole: UserRole; onPick: (role: UserRole, start: string) => void }> = ({ items, activeRole, onPick }) => {
  const { t } = useI18n();
  return (
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ role, icon: Icon, title, text, start }) => {
          const active = role === activeRole;
          return (
            <li key={role}>
              <button
                type="button"
                onClick={() => onPick(role, start)}
                aria-pressed={active}
                className={`h-full w-full text-start rounded-3xl border p-5 transition-all hover:shadow-lg focus-visible:ring-2 focus-visible:ring-gold ${active ? 'border-gold bg-gold/5' : 'border-slate-200 bg-white hover:border-gold/60'}`}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/10 text-gold-deep"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="mt-4 block font-bold text-slate-900">{t(title)}</span>
                <span className="mt-1 block text-sm text-slate-600">{t(aiKey(text, AI_ENABLED))}</span>
                <span className="mt-4 inline-block text-xs font-bold text-gold-deep">{active ? t('profiles.current') : t('profiles.open')}</span>
              </button>
            </li>
          );
        })}
      </ul>
  );
};
