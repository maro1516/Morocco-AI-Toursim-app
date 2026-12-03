import React, { useState } from 'react';
import { Download, Trash2, Loader2 } from 'lucide-react';
import { dataService } from '../services/dataService';
import { setConsent, useConsent } from '../services/telemetry';

/** Law 09-08 rights in one place: download data, change analytics choice, delete account. */
export const AccountData: React.FC<{ onNotify?: (msg: string, type?: 'success' | 'error' | 'info') => void }> = ({ onNotify }) => {
  const consent = useConsent();
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null);
  const [confirmText, setConfirmText] = useState('');

  const handleExport = async () => {
    setBusy('export');
    try {
      const data = await dataService.exportMyData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      Object.assign(document.createElement('a'), { href: url, download: `morocco-ai-tour-my-data-${new Date().toISOString().slice(0, 10)}.json` }).click();
      URL.revokeObjectURL(url);
      onNotify?.('Your data was downloaded.', 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return;
    setBusy('delete');
    try {
      await dataService.deleteMyAccount();
      onNotify?.('Your account and data were deleted.', 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Deletion failed.', 'error');
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="my-data-title" className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 space-y-6">
      <h3 id="my-data-title" className="text-lg font-bold text-slate-900">My data &amp; privacy</h3>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Download a copy of everything stored about you (JSON).</p>
        <button type="button" onClick={handleExport} disabled={busy !== null}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-cedar disabled:opacity-50">
          {busy === 'export' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Download my data
        </button>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Anonymous usage analytics: <strong>{consent === 'granted' ? 'on' : 'off'}</strong></p>
        <button type="button" onClick={() => setConsent(consent === 'granted' ? 'denied' : 'granted')}
          className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-200">
          {consent === 'granted' ? 'Turn off' : 'Turn on'}
        </button>
      </div>
      <div className="pt-6 border-t border-slate-100 space-y-3">
        <p className="text-sm text-slate-600">
          Delete your account permanently: your profile, trips, booking requests, expenses and receipts are erased. This cannot be undone.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <label className="sr-only" htmlFor="delete-confirm">Type DELETE to confirm</label>
          <input id="delete-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="Type DELETE to confirm"
            className="flex-1 px-4 py-2 border border-slate-200 rounded-xl text-sm" />
          <button type="button" onClick={handleDelete} disabled={confirmText !== 'DELETE' || busy !== null}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-xl text-sm font-bold hover:bg-rose-700 disabled:opacity-40">
            {busy === 'delete' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Delete my account
          </button>
        </div>
      </div>
    </section>
  );
};
