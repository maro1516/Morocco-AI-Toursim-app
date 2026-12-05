import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share2 } from 'lucide-react';
import { useI18n, type Key } from '../services/i18n';
import { RANKS } from '../services/explorer';
import { computeQuests } from '../services/quests';
import { cardName, drawExplorerCard, shareExplorerCard, type CardInput } from '../services/explorerCard';
import { SHARE_ID } from './ExplorerMoments';
import type { ExplorerData } from '../hooks/useExplorerData';

// MSJ-357 (epic MSJ-354): share the explorer rank as a Stories image. Built on this device (canvas), shared with the
// browser's share sheet or downloaded. No upload, no server, nothing stored. The name is drawn only when the box is ticked.

type Preview = { state: 'loading' } | { state: 'ready'; blob: Blob; url: string } | { state: 'error' };

export const ExplorerShare: React.FC<{ data: ExplorerData; name?: string | null }> = ({ data, name }) => {
  const { t, lang } = useI18n();
  const { rank: r, stamps, input, status, citiesReady } = data;
  const [showName, setShowName] = useState(false);
  const [preview, setPreview] = useState<Preview>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const urlRef = useRef<string | null>(null);

  const visible = r.rank !== null && status !== 'loading' && citiesReady;
  const usableName = cardName(name);
  const tier = r.rank ? RANKS.indexOf(r.rank) + 1 : 0;
  const unlocked = stamps.filter((s) => s.unlocked);
  const quests = computeQuests(input);
  const questsDone = quests.filter((q) => q.complete).length;
  const rankName = r.rank ? t(`explorer.rank.${r.rank}` as Key) : '';
  const stampsLine = t('stamps.count', { n: String(unlocked.length), total: String(stamps.length) });
  const questsLine = t('explorer.quests.summary', { done: String(questsDone), total: String(quests.length) });
  const emojiKey = unlocked.map((s) => s.emoji).join('');

  const card: CardInput = useMemo(() => ({
    rtl: lang === 'ar', tier, eyebrow: t('explorer.title'), rankName, stampsLine, questsLine,
    emojis: unlocked.map((s) => s.emoji), name: showName ? usableName : null, site: 'moroccoaitour.com',
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [lang, tier, rankName, stampsLine, questsLine, emojiKey, showName, usableName]);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    setPreview({ state: 'loading' }); setNote(null);
    drawExplorerCard(card)
      .then((blob) => {
        if (!live) return;
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setPreview({ state: 'ready', blob, url });
      })
      .catch(() => { if (live) setPreview({ state: 'error' }); });
    return () => { live = false; if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null; } };
  }, [visible, card, attempt]);

  if (!visible) return null;

  const share = async () => {
    if (preview.state === 'error') { setAttempt((n) => n + 1); return; } // MSJ-358: the button stays enabled and retries
    if (preview.state !== 'ready' || busy) return;
    setBusy(true); setNote(null);
    try {
      const res = await shareExplorerCard(preview.blob, 'moroccoaitour.com');
      setNote({ kind: 'ok', text: t(`explorer.share.${res}` as Key) });
    } catch {
      setNote({ kind: 'error', text: t('explorer.share.error') });
    } finally { setBusy(false); }
  };

  return (
    <section id={SHARE_ID} tabIndex={-1} aria-labelledby="explorer-share-title" className="rounded-3xl bg-white border border-slate-100 shadow-sm p-5 sm:p-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep">
      <h2 id="explorer-share-title" className="text-xs font-bold uppercase tracking-widest text-gold-deep">{t('explorer.share.title')}</h2>
      <p className="mt-1 text-sm text-slate-600">{t('explorer.share.hint')}</p>

      <div className="mt-4 flex flex-col sm:flex-row gap-5 sm:items-start">
        <div className="shrink-0 self-center sm:self-auto w-40 aspect-[9/16] rounded-2xl overflow-hidden bg-cedar/10 border border-slate-200 flex items-center justify-center">
          {preview.state === 'ready' && (
            <img src={preview.url} width={160} height={284} className="w-full h-full object-cover"
              alt={t('explorer.share.alt', { rank: rankName, stamps: stampsLine, quests: questsLine })} />
          )}
          {preview.state === 'loading' && <p role="status" className="px-3 text-center text-sm text-slate-700">{t('explorer.share.preparing')}</p>}
          {preview.state === 'error' && (
            <div role="alert" className="px-3 text-center text-sm text-rose-700">
              <p>{t('explorer.share.error')}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-2 link min-h-[44px]">{t('explorer.share.retry')}</button>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          {usableName && (
            <label className="flex items-start gap-3 min-h-[44px] cursor-pointer">
              <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-cedar rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep" />
              <span className="text-sm font-semibold text-slate-800">
                {t('explorer.share.name')}
                <span className="block font-normal text-slate-600">{t('explorer.share.nameHint')}</span>
              </span>
            </label>
          )}
          <button type="button" onClick={() => void share()} disabled={preview.state === 'loading' || busy}
            className="btn-primary inline-flex items-center justify-center gap-2 min-h-[48px] disabled:opacity-60 disabled:cursor-not-allowed">
            <Share2 size={18} aria-hidden="true" />{t('explorer.share.button')}
          </button>
          <p role={note?.kind === 'error' ? 'alert' : 'status'} className={`text-sm ${note?.kind === 'error' ? 'text-rose-700' : 'text-slate-700'}`}>{note?.text}</p>
        </div>
      </div>
    </section>
  );
};
