import React, { useEffect, useState } from 'react';
import { onPasswordRecovery, updatePassword } from '../services/session';

/** Appears when the visitor opens a password-reset link, to choose the new password. */
export const NewPasswordModal: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'done'>('idle');
  const [error, setError] = useState('');

  useEffect(() => onPasswordRecovery(() => setOpen(true)), []);
  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatus('saving');
    try { await updatePassword(password); setStatus('done'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not change the password'); setStatus('idle'); }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="newpw-title" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60">
      <form onSubmit={submit} className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4">
        <h2 id="newpw-title" className="text-xl font-serif font-bold text-slate-900">Choose a new password</h2>
        {status === 'done' ? (
          <>
            <p className="text-sm text-emerald-700">Your password has been changed and you are signed in.</p>
            <button type="button" onClick={() => setOpen(false)} className="w-full py-3 rounded-2xl bg-slate-900 text-white font-bold">Continue</button>
          </>
        ) : (
          <>
            <input type="password" required minLength={8} autoComplete="new-password" placeholder="New password (8+ characters)"
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl" />
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={status === 'saving'} className="w-full py-3 rounded-2xl bg-slate-900 text-white font-bold disabled:opacity-60">
              {status === 'saving' ? 'Saving…' : 'Save new password'}
            </button>
          </>
        )}
      </form>
    </div>
  );
};
