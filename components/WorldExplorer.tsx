// GAME-2: playable Morocco exploration game at /game. Rules and content come from src/game (GAME-1).
// Offline only: no AI call here (world prompts go through the `ai` Edge Function later, GAME-4).
// Progress lives in this tab's memory only; saving to Supabase is GAME-3.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '../services/i18n';
import {
  MOROCCAN_REALMS,
  type MoroccanRealm,
} from '../src/game/destinations';
import {
  awardLandmarkStampAndRegion,
  createInitialPassport,
  findNearestApproachLandmark,
  getExplorerRank,
  mapKeyboardEventToAction,
  moveExplorerPosition,
  projectLatLngToSvg,
  type ExplorerPassportState,
  type GameScreenState,
  type LatLngPoint,
} from '../src/game/explorerLogic';

type Dir = 'north' | 'south' | 'west' | 'east';
type Slot = 0 | 1 | 2;

/** Start in Rabat, the capital. */
const START: LatLngPoint = { lat: 34.02, lng: -6.84 };

const DIR_BY_KEY: Record<string, Dir> = {
  key_w: 'north',
  arrow_up: 'north',
  key_s: 'south',
  arrow_down: 'south',
  key_a: 'west',
  arrow_left: 'west',
  key_d: 'east',
  arrow_right: 'east',
};

const SLOT_KEYS = ['Space', 'E', 'Q'] as const;

export function WorldExplorer({ start = START }: { start?: LatLngPoint } = {}) {
  const { t } = useI18n();
  const [screen, setScreen] = useState<GameScreenState>('title');
  const [pos, setPos] = useState<LatLngPoint>(start);
  const [steps, setSteps] = useState(0);
  const [passport, setPassport] = useState<ExplorerPassportState>(createInitialPassport);
  // Discoveries already made, per realm id.
  const [found, setFound] = useState<Record<string, Slot[]>>({});
  const [notice, setNotice] = useState('');

  const nearby: MoroccanRealm | null = useMemo(
    () => findNearestApproachLandmark(pos)?.realm ?? null,
    [pos],
  );
  const nearbyFound: Slot[] = nearby ? found[nearby.id] ?? [] : [];
  const rank = getExplorerRank(passport.xp);

  const move = (dir: Dir) => {
    if (screen !== 'playing') return;
    const next = moveExplorerPosition(pos, dir);
    if (next.lat === pos.lat && next.lng === pos.lng) {
      setNotice(t('game.edge'));
      return;
    }
    setNotice('');
    setPos(next);
    setSteps((s) => s + 1);
  };

  const discover = (slot: Slot) => {
    if (screen !== 'playing' || !nearby || nearbyFound.includes(slot)) return;
    const action = nearby.discoveries[slot];
    const completesExpedition = nearbyFound.length === 2;
    setFound((f) => ({ ...f, [nearby.id]: [...(f[nearby.id] ?? []), slot] }));
    setPassport((prev) => {
      let next: ExplorerPassportState = { ...prev, xp: prev.xp + action.xpReward };
      if (!next.collectedStamps.includes(nearby.id)) {
        next = awardLandmarkStampAndRegion(next, nearby).updatedPassport;
      }
      if (completesExpedition) {
        next = { ...next, expeditionsCompleted: next.expeditionsCompleted + 1 };
      }
      return next;
    });
    setNotice(
      completesExpedition
        ? t('game.allDone', { name: nearby.name })
        : t('game.gained', { label: action.label, xp: String(action.xpReward) }),
    );
  };

  const togglePause = () => {
    setScreen((s) => (s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s));
  };

  // Keyboard: read at each render so the handlers always see the current position and screen.
  useKeyboard((code) => {
    const action = mapKeyboardEventToAction(code, 'dual');
    if (!action) return false;
    if (action.kind === 'pause') togglePause();
    else if (action.kind === 'move') move(DIR_BY_KEY[action.genieKey]);
    else if (action.kind === 'discover') discover(action.slotIndex);
    else return false;
    return true;
  });

  const landmarkPoints = MOROCCAN_REALMS.map((r) => ({ realm: r, ...projectLatLngToSvg(r.coordinates) }));
  const player = projectLatLngToSvg(pos);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 text-stone-900 dark:text-stone-100">
      <h1 className="font-serif text-3xl">{t('game.title')}</h1>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
        {t('game.intro')}
      </p>

      {screen === 'title' && (
        <section className="mt-6 rounded-xl border border-stone-300 p-6 dark:border-stone-700">
          <p className="text-lg">{t('game.rank')}: {rank.title}</p>
          <p className="mt-1 text-sm">
            {t('game.controls', { discover: 'Space, E or Q', pause: 'Escape or P', wasd: 'WASD' })}
          </p>
          <button
            type="button"
            onClick={() => setScreen('playing')}
            className="mt-5 min-h-[44px] rounded-lg bg-stone-900 px-5 py-2 text-white dark:bg-amber-400 dark:text-stone-900"
          >
            {t('game.start')}
          </button>
        </section>
      )}

      {screen !== 'title' && (
        <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,420px)_1fr]">
          <div>
            <svg
              role="img"
              aria-label={t('game.mapLabel')}
              viewBox="0 0 420 420"
              className="w-full rounded-xl border border-stone-300 bg-amber-50 dark:border-stone-700 dark:bg-stone-900"
            >
              {landmarkPoints.map(({ realm, x, y }) => {
                const done = passport.collectedStamps.includes(realm.id);
                return (
                  <g key={realm.id}>
                    <circle cx={x} cy={y} r={done ? 7 : 5} fill={realm.accentHex} stroke="#1c1917" strokeWidth={1} />
                    <text x={x + 9} y={y + 4} fontSize={11} className="fill-stone-700 dark:fill-stone-200">
                      {realm.name}
                    </text>
                  </g>
                );
              })}
              <circle cx={player.x} cy={player.y} r={6} fill="#dc2626" stroke="#ffffff" strokeWidth={2} />
            </svg>

            <div className="mt-4 grid w-fit grid-cols-3 gap-2">
              <span />
              <DirButton label={t('game.walkN')} onClick={() => move('north')} disabled={screen !== 'playing'}>↑</DirButton>
              <span />
              <DirButton label={t('game.walkW')} onClick={() => move('west')} disabled={screen !== 'playing'}>←</DirButton>
              <DirButton label={t('game.walkS')} onClick={() => move('south')} disabled={screen !== 'playing'}>↓</DirButton>
              <DirButton label={t('game.walkE')} onClick={() => move('east')} disabled={screen !== 'playing'}>→</DirButton>
            </div>
          </div>

          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Stat label={t('game.rank')} value={rank.title} />
              <Stat label={t('game.xp')} value={`${passport.xp} / ${rank.nextRankXp}`} />
              <Stat label={t('game.stamps')} value={`${passport.collectedStamps.length} / ${MOROCCAN_REALMS.length}`} />
              <Stat label={t('game.steps')} value={String(steps)} />
            </dl>

            {nearby ? (
              <section aria-labelledby="landmark-title" className="rounded-xl border border-stone-300 p-4 dark:border-stone-700">
                <h2 id="landmark-title" className="font-serif text-xl">{nearby.name}</h2>
                <p className="text-sm text-stone-600 dark:text-stone-300">{nearby.subtitle}</p>
                <p className="mt-2 text-sm">{nearby.historicalFacts[0]}</p>
                <div className="mt-4 flex flex-col gap-2">
                  {nearby.discoveries.map((d, i) => {
                    const slot = i as Slot;
                    const done = nearbyFound.includes(slot);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={done || screen !== 'playing'}
                        onClick={() => discover(slot)}
                        className="min-h-[44px] rounded-lg border border-stone-300 px-3 py-2 text-left disabled:opacity-60 dark:border-stone-600"
                      >
                        <span className="font-medium">{d.label}</span>{' '}
                        <span className="text-xs text-stone-500">
                          {done ? t('game.done') : t('game.discoverKey', { key: SLOT_KEYS[slot], n: String(d.xpReward) })}
                        </span>
                        <span className="block text-xs text-stone-600 dark:text-stone-300">{d.shortHint}</span>
                      </button>
                    );
                  })}
                </div>
                {nearbyFound.length > 0 && (
                  <p className="mt-3 text-sm">
                    {t('game.darija')}: <strong>{nearby.darija.latin}</strong> ({nearby.darija.meaning})
                  </p>
                )}
              </section>
            ) : (
              <p className="text-sm text-stone-600 dark:text-stone-300">
                {t('game.noLandmark')}
              </p>
            )}

            <p role="status" aria-live="polite" className="min-h-[1.5rem] text-sm">{notice}</p>

            <button
              type="button"
              onClick={togglePause}
              className="min-h-[44px] rounded-lg border border-stone-300 px-4 py-2 text-sm dark:border-stone-600"
            >
              {screen === 'paused' ? t('game.resume') : t('game.pause')}
            </button>
            {screen === 'paused' && <p className="text-sm">{t('game.paused')}</p>}
          </div>
        </div>
      )}
    </main>
  );
}

function DirButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-300 text-lg disabled:opacity-50 dark:border-stone-600"
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-stone-200 p-3 dark:border-stone-700">
      <dt className="text-xs text-stone-500 dark:text-stone-400">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

/** Window keydown listener. Re-registered each render so it always sees the current position and screen. Ignores typing in fields. */
function useKeyboard(handle: (code: string) => boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (handle(e.code)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}
