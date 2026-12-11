// MSJ-485: French and Spanish text for the bundled destinations (descriptions, highlights, places) and the
// catalogue (riads, treks, food, events). Machine translation, to be reviewed by a person: see data/i18n/README.md.
//
// The dictionaries are keyed by the English text, so an entry applies only while the stored English is unchanged.
// A text that was edited in the admin, added later or suggested by the AI has no entry and shows as written.
// Each language loads on demand, so English visitors download nothing extra. Arabic keeps the English for now.
import { useEffect, useSyncExternalStore } from 'react';
import { useI18n, type Lang } from './i18n';

type Dict = Record<string, string>;

const loaders: Partial<Record<Lang, () => Promise<{ default: Dict }>>> = {
  fr: () => import('../data/i18n/content.fr.json'),
  es: () => import('../data/i18n/content.es.json'),
};

const dicts: Partial<Record<Lang, Dict>> = {};
const loading: Partial<Record<Lang, Promise<void>>> = {};
const listeners = new Set<() => void>();
let version = 0;

/** Loads one language's dictionary (once). Resolves at once for a language without one. */
export function loadContentText(lang: Lang): Promise<void> {
  const load = loaders[lang];
  if (!load || dicts[lang]) return Promise.resolve();
  loading[lang] ??= load()
    .then((m) => {
      dicts[lang] = m.default;
      version += 1;
      listeners.forEach((l) => l());
    })
    .catch(() => {
      // Offline or a failed chunk: keep the English and try again next time.
      delete loading[lang];
    });
  return loading[lang]!;
}

/** The text in `lang` when a translation of exactly this English text is loaded, otherwise the text itself. */
export function contentText(text: string | undefined, lang: Lang): string {
  if (!text) return text ?? '';
  return dicts[lang]?.[text] ?? text;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getVersion = () => version;

/** `ct(text)` in the visitor's language; re-renders once the dictionary has loaded. */
export function useContentText(): (text?: string) => string {
  const { lang } = useI18n();
  useSyncExternalStore(subscribe, getVersion, getVersion);
  useEffect(() => {
    loadContentText(lang);
  }, [lang]);
  return (text?: string) => contentText(text, lang);
}
