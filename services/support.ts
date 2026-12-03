// Help & support answers about how the platform works. They are exact, so they are
// answered locally (instantly, offline) before anything is sent to the AI.
// The same topics (data/faq.json) feed the public FAQ page (/faq), in English, French and Arabic.
import type { Lang } from './i18n';

import faq from '../data/faq.json';

export const SUPPORT_EMAIL = faq.email;

type Text = Record<Lang, string>;

export interface SupportTopic {
  id: string;
  /** Lower-case keywords in any language. Latin words match the start of a word; Arabic words match anywhere. */
  words: string[];
  question: Text;
  answer: Text;
}

/** Topics live in data/faq.json so the build can pre-render the /faq page from the same text. */
export const SUPPORT_TOPICS: SupportTopic[] = faq.topics;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const isLatin = (w: string) => /^[a-z0-9 ]+$/.test(w);

/** Best matching support answer in `lang`, or null when the question is not about the platform. */
export function supportAnswer(question: string, lang: Lang = 'en'): string | null {
  const q = norm(question);
  const tokens = q.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let best: { topic: SupportTopic; hits: number } | null = null;
  // Topics are listed from most to least specific; ties keep the earlier one.
  for (const topic of SUPPORT_TOPICS) {
    const words = topic.words.map(norm);
    const phraseHits = words.filter((w) => w.includes(' ') && q.includes(w)).length;
    // Each word of the question counts once. Latin words match the start of a word ("book"
    // matches "booking"), except very short ones ("ai", "app"), which must match exactly.
    // Arabic words match anywhere in the word, since articles attach to the front.
    const matches = (t: string, w: string) =>
      isLatin(w) ? (w.length <= 3 ? t === w : t.startsWith(w)) : t.includes(w);
    const tokenHits = tokens.filter((t) => words.some((w) => !w.includes(' ') && matches(t, w))).length;
    const hits = phraseHits + tokenHits;
    if (hits && (!best || hits > best.hits)) best = { topic, hits };
  }
  return best ? best.topic.answer[lang] : null;
}
