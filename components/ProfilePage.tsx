import React, { useEffect, useState } from 'react';
import { OfficialAccounts } from './atoms/OfficialAccounts';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { removeAvatar, updateProfile, uploadAvatar } from '../services/session';
import { TRAVEL_PARTIES, TRIP_REASONS, type TravellerProfile } from '../types';
import { useI18n } from '../services/i18n';
import { Avatar } from './atoms/Avatar';
import { AccountData } from './AccountData';
import { PassportStamps } from './PassportStamps';
import { ExplorerRank } from './ExplorerRank';
import { ExplorerQuests } from './ExplorerQuests';
import { ExplorerShare } from './ExplorerShare';
import { ExplorerMoments } from './ExplorerMoments';
import { useMoments } from '../hooks/useMoments';
import { useExplorerData } from '../hooks/useExplorerData';

const STYLES: { id: NonNullable<TravellerProfile['travelStyle']>; label: string }[] = [
  { id: 'culture', label: 'Culture' }, { id: 'adventure', label: 'Adventure' }, { id: 'relaxation', label: 'Relaxation' },
  { id: 'history', label: 'History' }, { id: 'art', label: 'Art & architecture' }, { id: 'coastal', label: 'Coast & beaches' },
  { id: 'culinary', label: 'Food' }, { id: 'business', label: 'Business' },
];
const INTERESTS = ['Medinas', 'Desert', 'Mountains & hiking', 'Beaches & surf', 'Food & cooking', 'Crafts & souks', 'Architecture', 'Festivals & music', 'Photography', 'Wellness & hammam'];
const BUDGETS: { id: NonNullable<TravellerProfile['budgetLevel']>; label: string }[] = [
  { id: 'backpacker', label: 'Backpacker' }, { id: 'moderate', label: 'Moderate' }, { id: 'luxury', label: 'Luxury' },
];

const field = 'w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-gold/30';
const chip = (on: boolean) => `px-3 py-2 rounded-xl text-sm font-semibold border ${on ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'}`;

/** The signed-in traveller's profile: who they are and how they like to travel. */
export const ProfilePage: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => {
  const { currentUser } = useAuth();
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [p, setP] = useState<Omit<TravellerProfile, 'memberSince'>>({ interests: [], preferredLanguage: 'en' });
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const explorer = useExplorerData(); // MSJ-355: one read shared by the rank and the stamps
  const moments = useMoments(explorer); // MSJ-358: unlock moments, shown once

  useEffect(() => {
    if (!currentUser) return;
    setName(currentUser.name);
    const { memberSince: _m, ...rest } = currentUser.profile ?? { interests: [], preferredLanguage: 'en' as const };
    setP({ interests: [], preferredLanguage: 'en', ...rest });
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-serif font-bold text-slate-900 mb-3">Your profile</h1>
        <p className="text-slate-600 mb-6">Sign in to save your travel style, interests and saved trips.</p>
        <button type="button" onClick={onSignIn} className="px-6 py-3 rounded-2xl bg-slate-900 text-white font-bold">Sign in</button>
      </div>
    );
  }

  const set = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => { setP((x) => ({ ...x, [k]: v })); setStatus('idle'); };
  const toggleInterest = (i: string) =>
    set('interests', p.interests.includes(i) ? p.interests.filter((x) => x !== i) : [...p.interests, i].slice(0, 10));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Please enter your name.'); return; }
    setError('');
    setStatus('saving');
    try { await updateProfile({ name, ...p }); setStatus('saved'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save your profile'); setStatus('idle'); }
  };

  const changeAvatar = async (f: File) => {
    setAvatarBusy(true); setError('');
    try { await uploadAvatar(f); } catch (err) { setError(err instanceof Error ? err.message : 'Could not upload the picture'); }
    finally { setAvatarBusy(false); }
  };
  const dropAvatar = async () => {
    setAvatarBusy(true); setError('');
    try { await removeAvatar(); } catch (err) { setError(err instanceof Error ? err.message : 'Could not remove the picture'); }
    finally { setAvatarBusy(false); }
  };

  const since = currentUser.profile?.memberSince ? new Date(currentUser.profile.memberSince).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : null;

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-10 md:py-14 space-y-6">
      <header className="flex items-center gap-4">
        <Avatar name={name || currentUser.name} src={currentUser.avatar} size={72} />
        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-slate-900">{currentUser.name}</h1>
          <p className="text-sm text-slate-500">{currentUser.email}{since ? ` · Member since ${since}` : ''}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
            <label className={`cursor-pointer text-gold-deep hover:underline focus-within:ring-2 focus-within:ring-gold rounded ${avatarBusy ? 'opacity-60 pointer-events-none' : ''}`}>
              {avatarBusy ? 'Uploading…' : currentUser.avatar ? 'Change picture' : 'Add a picture'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void changeAvatar(f); }} />
            </label>
            {currentUser.avatar && !avatarBusy && (
              <button type="button" onClick={() => void dropAvatar()} className="text-slate-500 hover:text-red-700 hover:underline">Remove picture</button>
            )}
          </div>
        </div>
      </header>
      {/* MSJ-245: stamps from this traveller's own saves and trips. */}
      <ExplorerMoments moments={moments} />
      <ExplorerRank data={explorer} />
      <ExplorerQuests data={explorer} fresh={moments.quests} />
      <ExplorerShare data={explorer} name={currentUser.name} />
      <PassportStamps data={explorer} />

      <form onSubmit={save} className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 md:p-8 space-y-6">
        <div className="grid md:grid-cols-2 gap-4">
          <label className="block text-sm font-semibold text-slate-700">Name
            <input className={`${field} mt-1`} value={name} maxLength={120} onChange={(e) => { setName(e.target.value); setStatus('idle'); }} autoComplete="name" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">Home country
            <input className={`${field} mt-1`} value={p.homeCountry ?? ''} maxLength={80} onChange={(e) => set('homeCountry', e.target.value)} autoComplete="country-name" placeholder="e.g. France" />
          </label>
        </div>

        <label className="block text-sm font-semibold text-slate-700">About you <span className="font-normal text-slate-400">(optional)</span>
          <textarea className={`${field} mt-1`} rows={3} maxLength={300} value={p.bio ?? ''} onChange={(e) => set('bio', e.target.value)}
            placeholder="Travelling with kids, first time in Morocco, love photography…" />
        </label>

        <fieldset>
          <legend className="text-sm font-semibold text-slate-700 mb-2">Travel style</legend>
          <div className="flex flex-wrap gap-2">
            {STYLES.map((s) => (
              <button key={s.id} type="button" aria-pressed={p.travelStyle === s.id} onClick={() => set('travelStyle', p.travelStyle === s.id ? undefined : s.id)} className={chip(p.travelStyle === s.id)}>{s.label}</button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-slate-700 mb-2">Interests ({p.interests.length}/10)</legend>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((i) => (
              <button key={i} type="button" aria-pressed={p.interests.includes(i)} onClick={() => toggleInterest(i)} className={chip(p.interests.includes(i))}>{i}</button>
            ))}
          </div>
        </fieldset>

        <div className="grid md:grid-cols-2 gap-4">
          <fieldset>
            <legend className="text-sm font-semibold text-slate-700 mb-2">Budget</legend>
            <div className="flex flex-wrap gap-2">
              {BUDGETS.map((b) => (
                <button key={b.id} type="button" aria-pressed={p.budgetLevel === b.id} onClick={() => set('budgetLevel', b.id)} className={chip(p.budgetLevel === b.id)}>{b.label}</button>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-semibold text-slate-700">Preferred language
            <select className={`${field} mt-1`} value={p.preferredLanguage} onChange={(e) => set('preferredLanguage', e.target.value as TravellerProfile['preferredLanguage'])}>
              <option value="en">English</option><option value="fr">Français</option><option value="ar">العربية</option>
            </select>
          </label>
        </div>

        {/* MSJ-488: who travels and why, so the trip planner starts from them. Tap again to clear. Words shared with the planner. */}
        <p className="text-sm text-slate-500 -mb-2">{t('profile.tripHint')}</p>
        <div className="grid md:grid-cols-2 gap-4">
          <fieldset>
            <legend className="text-sm font-semibold text-slate-700 mb-2">{t('planner.travellers')}</legend>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_PARTIES.map((w) => (
                <button key={w} type="button" aria-pressed={p.travelParty === w} onClick={() => set('travelParty', p.travelParty === w ? undefined : w)} className={`${chip(p.travelParty === w)} min-h-[44px]`}>{t(`planner.travellers.${w}`)}</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold text-slate-700 mb-2">{t('planner.purpose')}</legend>
            <div className="flex flex-wrap gap-2">
              {TRIP_REASONS.map((g) => (
                <button key={g} type="button" aria-pressed={p.tripReason === g} onClick={() => set('tripReason', p.tripReason === g ? undefined : g)} className={`${chip(p.tripReason === g)} min-h-[44px]`}>{t(`planner.purpose.${g}`)}</button>
              ))}
            </div>
          </fieldset>
        </div>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={status === 'saving'} className="px-6 py-3 rounded-2xl bg-slate-900 text-white font-bold flex items-center gap-2 hover:bg-cedar disabled:opacity-60">
            {status === 'saving' && <Loader2 className="w-4 h-4 animate-spin" />} Save profile
          </button>
          {status === 'saved' && <span role="status" className="text-sm text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Saved</span>}
        </div>
      </form>

      <AccountData />
      {/* MSJ-203: our official accounts, once the owner gives them (renders nothing while data/social.json is empty). */}
      <OfficialAccounts className="text-sm text-slate-600" />
    </div>
  );
};
