// MSJ-358: a short brass chime made with Web Audio (no audio file). Muted by default; the choice is a UI preference in
// localStorage. Browsers only allow sound after a user gesture, so the context is created on the first tap/key
// (or the sound toggle tap) and a chime before that is skipped silently: the text announcement always stays.

export const SOUND_KEY = 'mat_explorer_sound_v1';

export function soundOn(): boolean {
  try { return localStorage.getItem(SOUND_KEY) === '1'; } catch { return false; }
}
export function setSoundOn(on: boolean): void {
  try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch { /* storage blocked: stays muted next time */ }
}

type Ctor = typeof AudioContext;
let ctx: AudioContext | null = null;
let gesture = false;

function audioCtor(): Ctor | null {
  const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** Call from a user gesture (the toggle does). Safe to call again. */
export function unlockAudio(): void {
  gesture = true;
  const C = audioCtor();
  if (!C) return;
  try {
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* no audio on this device */ }
}

if (typeof window !== 'undefined') {
  const once = () => { unlockAudio(); for (const e of ['pointerdown', 'keydown', 'touchstart']) window.removeEventListener(e, once); };
  for (const e of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(e, once, { passive: true });
}

/** Two brass notes (C5 then G5): sawtooth through a low-pass, quick attack, soft decay. False when nothing was played. */
export function playChime(opts: { force?: boolean } = {}): boolean {
  if (!gesture || (!opts.force && !soundOn())) return false;
  const C = audioCtor();
  if (!C) return false;
  try {
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    [[523.25, 0], [783.99, 0.16]].forEach(([freq, at]) => {
      const c = ctx!;
      const osc = c.createOscillator();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t0 + at);
      filter.frequency.exponentialRampToValueAtTime(2600, t0 + at + 0.06); // the "blare" of a brass attack
      filter.frequency.exponentialRampToValueAtTime(700, t0 + at + 0.7);
      gain.gain.setValueAtTime(0.0001, t0 + at);
      gain.gain.exponentialRampToValueAtTime(0.14, t0 + at + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.8);
      osc.connect(filter).connect(gain).connect(c.destination);
      osc.start(t0 + at);
      osc.stop(t0 + at + 0.85);
    });
    return true;
  } catch { return false; }
}
