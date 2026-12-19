import React, { useId, useState } from 'react';
import { Share2 } from 'lucide-react';
import { useI18n, type Key } from '../../services/i18n';
import { shareUrl } from '../../config/social';

// MSJ-203: one share action for public pages (destinations, guides, planner routes). The browser's own share
// sheet when it has one (Web Share API), else the link is copied to the clipboard; if neither works the link is
// shown, selected, so it can be copied by hand. No third-party script, no tracker, nothing sent to a server.

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Shares `url` with the share sheet, or copies it. Never throws. */
export async function shareLink(data: { url: string; title: string; text?: string }, nav: Navigator = navigator): Promise<ShareOutcome> {
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title: data.title, text: data.text, url: data.url });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'cancelled'; // the visitor closed the sheet
      // Some browsers refuse (NotAllowedError, no user gesture left): fall back to copying the link.
    }
  }
  try {
    if (!nav.clipboard?.writeText) return 'failed';
    await nav.clipboard.writeText(data.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

const STATUS: Record<Exclude<ShareOutcome, 'cancelled'>, Key> = { shared: 'share.shared', copied: 'share.copied', failed: 'share.failed' };

interface Props {
  /** Path of a PUBLIC page ("/guides/x", "/planner?cities=a,b"). Never a private or sign-in-only address. */
  path: string;
  /** What is shared, e.g. the city or guide name; used in the share sheet and the button's accessible name. */
  title: string;
  text?: string;
  /** Visible label key; defaults to "Share". */
  label?: Key;
  className?: string;
}

export const ShareButton: React.FC<Props> = ({ path, title, text, label, className }) => {
  const labelKey: Key = label ?? 'share.button';
  const { t } = useI18n();
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const statusId = useId();
  const url = shareUrl(path);

  const onClick = async () => {
    setBusy(true);
    setOutcome(null);
    const res = await shareLink({ url, title, text });
    setOutcome(res === 'cancelled' ? null : res);
    setBusy(false);
  };

  return (
    <div className={`inline-flex flex-col items-start gap-1 ${className ?? ''}`} data-share>
      <button type="button" onClick={() => void onClick()} disabled={busy} aria-describedby={statusId}
        aria-label={t('share.aria', { label: t(labelKey), title })}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full bg-white text-slate-900 text-sm font-bold border border-slate-300 transition-colors hover:border-gold-deep hover:text-gold-deep disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep">
        <Share2 className="w-4 h-4" aria-hidden="true" />
        {t(labelKey)}
      </button>
      {/* Always mounted so screen readers announce the result. */}
      <p id={statusId} role="status" aria-live="polite" className={`text-sm ${outcome === 'failed' ? 'text-red-700' : 'text-cedar'} ${outcome ? '' : 'sr-only'}`}>
        {outcome && outcome !== 'cancelled' ? t(STATUS[outcome]) : ''}
      </p>
      {outcome === 'failed' && (
        <label className="text-xs text-slate-600 w-full">
          {t('share.linkLabel')}
          <input type="text" readOnly value={url} onFocus={(e) => e.currentTarget.select()}
            className="mt-1 block w-full min-w-[16rem] rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-900" />
        </label>
      )}
    </div>
  );
};
