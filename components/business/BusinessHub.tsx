// MSJ-217: "Company tools", one entry point for the Perk-benchmark features. A card per tool says what it does
// and who it is for (discoverability, signifiers); opening one keeps a visible way back (mapping, conceptual model).
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Building2, type LucideIcon } from 'lucide-react';
import { useBizI18n, type BizKey } from '../../services/i18nBusiness';
import { useDemoRole } from '../../services/demo';
import { TOOLS, toolsFor, type ToolId } from './tools';
import type { User } from '../../types';

const AUDIENCE_KEY: Record<'everyone' | 'managers' | 'finance', BizKey> = {
  everyone: 'hub.for.everyone', managers: 'hub.for.managers', finance: 'hub.for.finance',
};

export const BusinessHub: React.FC<{ user: User; initial?: ToolId }> = ({ user, initial }) => {
  const { t } = useBizI18n();
  const demo = useDemoRole();
  const [open, setOpen] = useState<ToolId | null>(initial ?? null);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Moving focus to the new heading tells keyboard and screen-reader users the view changed (not on first paint).
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    heading.current?.focus();
  }, [open]);

  if (!user || user.id === 'guest') return <p className="text-slate-700">{t('hub.signIn')}</p>;
  if (!user.companyId && !demo) {
    return (
      <div className="flex items-start gap-3 rounded-3xl bg-ivoire p-6 text-slate-700">
        <Building2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        <p>{t('hub.noCompany')}</p>
      </div>
    );
  }

  const roles = user.roles ?? [user.role];
  const visible = toolsFor(roles);
  const tool = open ? TOOLS.find((x) => x.id === open) : null;

  if (tool) {
    const Panel = tool.Panel;
    return (
      <div className="space-y-5">
        <button type="button" onClick={() => setOpen(null)} className="link">
          <ArrowLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" /> {t('hub.back')}
        </button>
        <div>
          <h3 ref={heading} tabIndex={-1} className="font-serif text-2xl font-bold text-slate-900 outline-none">{t(tool.title)}</h3>
          <p className="mt-1 text-slate-600">{t(tool.desc)}</p>
        </div>
        {demo && <p className="rounded-2xl bg-ivoire px-4 py-3 text-sm text-slate-700">{t('hub.demo')}</p>}
        <Panel user={user} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 ref={heading} tabIndex={-1} className="font-serif text-2xl font-bold text-slate-900 outline-none">{t('hub.title')}</h3>
        <p className="mt-1 text-slate-600">{t('hub.subtitle')}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((x) => {
          const Icon: LucideIcon = x.icon;
          return (
            <li key={x.id}>
              <button type="button" onClick={() => setOpen(x.id)}
                className="group flex h-full w-full flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-5 text-start shadow-sm transition hover:border-gold-deep hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep">
                <span className="flex items-center justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ivoire text-gold-deep"><Icon aria-hidden="true" className="h-5 w-5" /></span>
                  {/* Only restricted tools carry a label: a chip on every card would say nothing (signal, not noise). */}
                  {x.audience !== 'everyone' && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{t(AUDIENCE_KEY[x.audience])}</span>}
                </span>
                <span className="font-bold text-slate-900 group-hover:text-gold-deep">{t(x.title)}</span>
                <span className="text-sm text-slate-600">{t(x.desc)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
