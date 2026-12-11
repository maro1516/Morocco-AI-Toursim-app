import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Mail, Lock, User as UserIcon, ArrowRight, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { isGoogleSignInEnabled, requestPasswordReset, signIn, signInWithGoogle, signUp } from '../services/session';
import { track } from '../services/telemetry';

interface AuthModalProps {
  onClose: () => void;
}

/** Email/password and Google sign-in through Supabase Auth. Roles are granted by admins, never chosen at sign-up. */
export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const { t } = useI18n();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  // Google is offered only once it is switched on in Supabase Auth; otherwise the
  // button would lead to a raw "provider is not enabled" error page.
  useEffect(() => {
    let active = true;
    isGoogleSignInEnabled().then((on) => { if (active) setGoogleEnabled(on); });
    return () => { active = false; };
  }, []);

  const handleGoogleLogin = async () => {
    setError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    }
  };

  const handleForgot = async () => {
    setError('');
    setInfo('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError(t('auth.enterEmailFirst')); return; }
    try {
      await requestPasswordReset(email.trim());
      setInfo(t('auth.resetSent', { email: email.trim() }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the reset email');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsLoading(true);
    try {
      if (isLogin) {
        await signIn(email.trim(), password);
        track('sign_in', { method: 'password' });
        onClose();
      } else {
        const needsConfirmation = await signUp(email.trim(), password, name.trim());
        track('sign_up', { method: 'email' });
        if (needsConfirmation) {
          setInfo(t('auth.confirm', { email: email.trim() }));
          setIsLogin(true);
        } else {
          onClose();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.genericError'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden relative"
      >
        <button 
          type="button"
          aria-label={t('common.close')}
          onClick={onClose}
          className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-full transition-colors z-10"
        >
          <X className="w-5 h-5 text-slate-400" />
        </button>

        <div className="p-8 md:p-12">
          <div className="mb-8 text-center">
            <div className="w-16 h-16 bg-gold rounded-2xl flex items-center justify-center text-white text-3xl shadow-lg mx-auto mb-6">
              🇲🇦
            </div>
            <h2 className="text-3xl font-bold font-serif text-slate-900 mb-2">
              {isLogin ? t('auth.welcome') : t('auth.join')}
            </h2>
            <p className="text-slate-500">
              {isLogin ? t('auth.signInSub') : t('auth.signUpSub')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="relative">
                <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder={t('auth.name')}
                  aria-label={t('auth.name')}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold transition-all"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="email"
                placeholder={t('auth.email')}
                aria-label={t('auth.email')}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold transition-all"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="password"
                placeholder={isLogin ? t('auth.password') : t('auth.passwordNew')}
                aria-label={t('auth.password')}
                required
                minLength={isLogin ? undefined : 8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold transition-all"
              />
            </div>

            {isLogin && (
              <div className="text-right -mt-2">
                <button type="button" onClick={handleForgot} className="text-sm text-slate-500 hover:text-gold font-semibold">{t('auth.forgot')}</button>
              </div>
            )}

            {info && (
              <div className="flex items-start gap-2 text-emerald-700 text-sm font-medium px-2">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{info}</span>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 text-marrakech text-sm font-medium px-2">
                <AlertCircle className="w-4 h-4" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 bg-gold text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-cedar transition-all shadow-lg shadow-gold/20 disabled:opacity-70"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {isLogin ? t('auth.signIn') : t('auth.create')}
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {googleEnabled && <div className="mt-6">
            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-100"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-slate-400">{t('auth.or')}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-4 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-slate-50 transition-all shadow-sm"
            >
              <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              {t('auth.google')}
            </button>
          </div>}

          <div className="mt-8 pt-8 border-t border-slate-100 text-center">
            <p className="text-slate-500">
              {isLogin ? t('auth.noAccount') : t('auth.haveAccount')}
              <button
                type="button"
                onClick={() => { setIsLogin(!isLogin); setError(''); setInfo(''); }}
                className="ml-2 text-gold font-bold hover:underline"
              >
                {isLogin ? t('auth.signUp') : t('auth.signIn')}
              </button>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
