import React, { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { playChime, setSoundOn, soundOn, unlockAudio } from '../services/chime';

// MSJ-358: the chime is muted by default. Turning it on is a tap, so it counts as the user gesture that lets the browser
// play sound; it answers with the chime itself (the effect is next to the control). The choice stays on this device.
export const SoundToggle: React.FC = () => {
  const { t } = useI18n();
  const [on, setOn] = useState(soundOn);
  const toggle = () => {
    const next = !on;
    setOn(next); setSoundOn(next);
    unlockAudio();
    if (next) playChime({ force: true });
  };
  return (
    <button
      type="button" aria-pressed={on} onClick={toggle}
      className={`inline-flex items-center gap-2 min-h-[44px] min-w-[44px] px-3 rounded-full border text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep ${on ? 'bg-cedar text-white border-cedar' : 'bg-white text-slate-800 border-slate-400'}`}
    >
      {on ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
      <span>{t('explorer.sound.label')}</span>
      <span aria-hidden="true" className="text-xs font-bold uppercase">{on ? t('explorer.sound.on') : t('explorer.sound.off')}</span>
    </button>
  );
};
