// MSJ-227: how to connect Claude or ChatGPT to the read-only MCP server, what it can read, and the privacy rules.
import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import { useBizI18n, type BizKey } from '../../services/i18nBusiness';
import { Section, StatusLine, type Status } from './ui';
import type { User } from '../../types';

const TOOL_KEYS: BizKey[] = ['mcp.tool.my_trips', 'mcp.tool.my_expenses', 'mcp.tool.pending_approvals', 'mcp.tool.policy_rules', 'mcp.tool.saved_plans'];

export const mcpUrl = (base = import.meta.env.VITE_SUPABASE_URL as string | undefined) =>
  base ? `${base.replace(/\/$/, '')}/functions/v1/mcp` : null;

export const McpConnectorPanel: React.FC<{ user: User }> = () => {
  const { t } = useBizI18n();
  const url = mcpUrl();
  const [status, setStatus] = useState<Status>(null);
  const copy = async () => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); setStatus({ kind: 'ok', text: t('mcp.copied') }); } catch { /* the address stays visible to copy by hand */ }
  };
  return (
    <div className="space-y-6">
      <StatusLine status={status} />
      <Section id="mcp-url" title={t('mcp.url')}>
        {url ? (
          <div className="flex flex-wrap items-center gap-3">
            <code dir="ltr" className="break-all rounded-xl bg-slate-100 px-3 py-2 font-mono text-sm text-slate-900">{url}</code>
            <button type="button" className="btn-secondary !min-h-[44px]" onClick={copy}><Copy aria-hidden="true" className="h-4 w-4" />{t('mcp.copy')}</button>
          </div>
        ) : <p className="text-sm text-slate-600">{t('mcp.notReady')}</p>}
      </Section>
      <Section id="mcp-steps" title={t('mcp.steps')}>
        <ol className="list-decimal space-y-1 ps-5 text-slate-700">
          <li>{t('mcp.step1')}</li><li>{t('mcp.step2')}</li><li>{t('mcp.step3')}</li>
        </ol>
      </Section>
      <Section id="mcp-what" title={t('mcp.what')} help={t('mcp.privacy')}>
        <ul className="list-disc space-y-1 ps-5 text-slate-700">{TOOL_KEYS.map((k) => <li key={k}>{t(k)}</li>)}</ul>
      </Section>
    </div>
  );
};
