import React from 'react';

import legal from '../data/legal.json';
import { LEGAL } from '../config/legal';
import { LegalIdentity } from './atoms/LegalIdentity';
import { aiGate } from '../services/brand';

// Plain-language policies describing what the platform actually does. The text lives in
// data/legal.json so the pre-rendered /privacy and /terms pages use exactly the same words.
// Sections marked `draft` await review by Moroccan counsel (MSJ-131) and say so on the page.
export const LEGAL_UPDATED = legal.updated;

type Table = { table: { head: string[]; rows: string[][] } };
type Block = string | string[] | Table;
type Section = { title: string; body: Block[]; draft?: boolean };
const PRIVACY = legal.privacy as Section[];
const TERMS = legal.terms as Section[];

const isTable = (b: Block): b is Table => typeof b === 'object' && !Array.isArray(b);

/** Turns https:// addresses in policy text into links. */
const linkify = (text: string) =>
  text.split(/(https:\/\/[^\s)]+)/g).map((part, i) =>
    part.startsWith('https://') ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="underline break-all">{part}</a> : part);

export const LegalPage: React.FC<{ kind: 'privacy' | 'terms' }> = ({ kind }) => {
  const sections = kind === 'privacy' ? PRIVACY : TERMS;
  return (
    <article className="max-w-3xl mx-auto px-4 md:px-6 py-12 md:py-16 text-slate-700">
      <h1 className="text-3xl md:text-4xl font-serif font-bold text-slate-900 mb-2">
        {kind === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
      </h1>
      <p className="text-sm text-slate-500">Last updated {LEGAL_UPDATED}</p>
      <LegalIdentity className="text-sm text-slate-600 mt-2" />
      <p className="text-sm text-slate-600 mt-2 mb-10">
        Contact: <a className="underline" href={`mailto:${LEGAL.supportEmail}`}>{LEGAL.supportEmail}</a>
        {' · '}Privacy requests: <a className="underline" href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>
      </p>
      {sections.map((s) => (
        <section key={s.title} className="mb-8">
          <h2 className="text-xl font-bold text-slate-900 mb-3 flex flex-wrap items-center gap-2">
            {s.title}
            {s.draft && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">Draft pending legal review</span>}
          </h2>
          {s.body.map((b, i) => {
            if (isTable(b)) {
              return (
                <div key={i} className="mb-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-start text-sm">
                    <thead className="bg-slate-50 text-slate-900">
                      <tr>{b.table.head.map((h) => <th key={h} scope="col" className="px-3 py-2 text-start font-semibold">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {b.table.rows.map((r) => (
                        <tr key={r[0]} className="border-t border-slate-100 align-top">
                          {r.map((c, j) => j === 0 ? <th key={j} scope="row" className="px-3 py-2 text-start font-medium">{c}</th> : <td key={j} className="px-3 py-2">{c}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            if (Array.isArray(b)) return <ul key={i} className="list-disc ps-6 space-y-2 mb-3">{b.map((li) => <li key={li}>{li}</li>)}</ul>;
            const text = aiGate(b);
            return text === null ? null : <p key={i} className="mb-3 leading-relaxed">{linkify(text)}</p>;
          })}
        </section>
      ))}
    </article>
  );
};
