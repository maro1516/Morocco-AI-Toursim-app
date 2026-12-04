import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, History, Plus, Save, Trash2, X } from 'lucide-react';
import {
  docProblems, loadDocVersions, newSectionId, saveInternalDoc,
  type DocBlock, type DocSection, type DocVersion, type InternalDoc, type InternalDocBody,
} from '../services/internalDocs';

// MSJ-292: admin editor for the business plan. Structured fields (no HTML), checked by the same rules as
// the database (migration 032). Saving refuses an outdated copy; every save keeps the previous version.

const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gold';
const iconBtn = 'inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30';

const BLANK: Record<DocBlock['type'], () => DocBlock> = {
  p: () => ({ type: 'p', text: '' }),
  list: () => ({ type: 'list', items: [{ text: '' }] }),
  checklist: () => ({ type: 'checklist', items: [{ text: '', done: false }] }),
  table: () => ({ type: 'table', head: ['Column 1', 'Column 2'], rows: [['', '']] }),
};
const BLOCK_LABEL: Record<DocBlock['type'], string> = { p: 'Paragraph', list: 'List', checklist: 'Checklist', table: 'Table' };

function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

const BlockEditor: React.FC<{ block: DocBlock; label: string; onChange: (b: DocBlock) => void }> = ({ block, label, onChange }) => {
  switch (block.type) {
    case 'p':
      return <textarea aria-label={label} className={`${input} min-h-[80px]`} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} />;
    case 'list':
      return (
        <div className="space-y-2">
          {block.items.map((it, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label={`${label}, item ${i + 1} label (optional)`} placeholder="Label (optional)" className={`${input} w-40 shrink-0`} value={it.label ?? ''}
                onChange={(e) => onChange({ ...block, items: block.items.map((x, k) => (k === i ? { ...x, label: e.target.value || undefined } : x)) })} />
              <input aria-label={`${label}, item ${i + 1}`} className={input} value={it.text}
                onChange={(e) => onChange({ ...block, items: block.items.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })} />
              <button type="button" className={iconBtn} aria-label={`Remove item ${i + 1}`} onClick={() => onChange({ ...block, items: block.items.filter((_, k) => k !== i) })}><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" className="text-xs font-semibold text-gold-deep" onClick={() => onChange({ ...block, items: [...block.items, { text: '' }] })}>+ Item</button>
        </div>
      );
    case 'checklist':
      return (
        <div className="space-y-2">
          {block.items.map((it, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="checkbox" aria-label={`${label}, item ${i + 1} done`} className="h-4 w-4 accent-gold" checked={it.done}
                onChange={(e) => onChange({ ...block, items: block.items.map((x, k) => (k === i ? { ...x, done: e.target.checked } : x)) })} />
              <input aria-label={`${label}, item ${i + 1}`} className={input} value={it.text}
                onChange={(e) => onChange({ ...block, items: block.items.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })} />
              <button type="button" className={iconBtn} aria-label={`Remove item ${i + 1}`} onClick={() => onChange({ ...block, items: block.items.filter((_, k) => k !== i) })}><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" className="text-xs font-semibold text-gold-deep" onClick={() => onChange({ ...block, items: [...block.items, { text: '', done: false }] })}>+ Item</button>
        </div>
      );
    case 'table': {
      const cols = block.head.length;
      return (
        <div className="space-y-2 overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr>
                {block.head.map((h, c) => (
                  <th key={c} className="p-1">
                    <div className="flex gap-1">
                      <input aria-label={`${label}, column ${c + 1} header`} className={`${input} font-semibold`} value={h}
                        onChange={(e) => onChange({ ...block, head: block.head.map((x, k) => (k === c ? e.target.value : x)) })} />
                      <button type="button" className={iconBtn} disabled={cols <= 1} aria-label={`Remove column ${c + 1}`}
                        onClick={() => onChange({ ...block, head: block.head.filter((_, k) => k !== c), rows: block.rows.map((r) => r.filter((_, k) => k !== c)) })}><X className="h-4 w-4" /></button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="p-1">
                      <input aria-label={`${label}, row ${r + 1}, column ${c + 1}`} className={input} value={cell}
                        onChange={(e) => onChange({ ...block, rows: block.rows.map((x, i) => (i === r ? x.map((y, k) => (k === c ? e.target.value : y)) : x)) })} />
                    </td>
                  ))}
                  <td><button type="button" className={iconBtn} aria-label={`Remove row ${r + 1}`} onClick={() => onChange({ ...block, rows: block.rows.filter((_, i) => i !== r) })}><X className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex gap-3 text-xs font-semibold text-gold-deep">
            <button type="button" onClick={() => onChange({ ...block, rows: [...block.rows, Array(cols).fill('')] })}>+ Row</button>
            <button type="button" disabled={cols >= 8} className="disabled:opacity-30" onClick={() => onChange({ ...block, head: [...block.head, `Column ${cols + 1}`], rows: block.rows.map((r) => [...r, '']) })}>+ Column</button>
          </div>
        </div>
      );
    }
    default:
      return null;
  }
};

export const BusinessPlanEditor: React.FC<{
  doc: InternalDoc;
  onSaved: (doc: InternalDoc) => void;
  onCancel: () => void;
}> = ({ doc, onSaved, onCancel }) => {
  const [title, setTitle] = useState(doc.title);
  const [body, setBody] = useState<InternalDocBody>(() => structuredClone(doc.body));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<DocVersion[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const problems = docProblems(title, body);
  const dirty = title !== doc.title || JSON.stringify(body) !== JSON.stringify(doc.body);

  useEffect(() => {
    if (!showHistory || versions) return;
    loadDocVersions(doc.slug).then(setVersions).catch((e) => setError((e as Error).message));
  }, [showHistory, versions, doc.slug]);

  const setSections = (f: (s: DocSection[]) => DocSection[]) => setBody((b) => ({ ...b, sections: f(b.sections) }));
  const setSection = (i: number, patch: Partial<DocSection>) => setSections((s) => s.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const save = async () => {
    if (problems.length) return;
    setSaving(true); setError(null);
    try {
      const updatedAt = await saveInternalDoc(doc.slug, title.trim(), body, doc.updatedAt);
      onSaved({ ...doc, title: title.trim(), body, updatedAt });
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  };

  const restore = (v: DocVersion) => {
    setTitle(v.title); setBody(structuredClone(v.body)); setShowHistory(false);
  };

  return (
    <form className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6" onSubmit={(e) => { e.preventDefault(); save(); }} aria-label="Edit the business plan">
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
        <span className="me-auto text-sm font-semibold text-slate-700">Editing{dirty ? ' · unsaved changes' : ''}</span>
        <button type="button" onClick={() => setShowHistory((v) => !v)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" aria-expanded={showHistory}>
          <History className="h-4 w-4" aria-hidden="true" />History
        </button>
        <button type="button" onClick={() => { if (!dirty || window.confirm('Discard your changes?')) onCancel(); }} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={saving || !dirty || problems.length > 0} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
          <Save className="h-4 w-4" aria-hidden="true" />{saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {problems.length > 0 && (
        <ul role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 list-disc ps-8">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
      )}

      {showHistory && (
        <section aria-labelledby="doc-history" className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 id="doc-history" className="font-bold text-slate-900">Earlier versions</h2>
          <p className="text-xs text-slate-500">Restoring loads a version into the editor; nothing changes until you save.</p>
          {!versions && <p className="mt-2 text-sm text-slate-500" role="status">Loading…</p>}
          {versions?.length === 0 && <p className="mt-2 text-sm text-slate-500">No earlier version yet: one is kept at every save.</p>}
          <ul className="mt-2 divide-y divide-slate-100">
            {versions?.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span><strong>{new Date(v.savedAt).toLocaleString()}</strong> · {v.title} · {v.body.sections.length} sections</span>
                <button type="button" className="text-xs font-semibold text-gold-deep" onClick={() => restore(v)}>Restore</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <label className="block text-xs font-bold uppercase tracking-wide text-slate-500">Title
          <input className={`${input} mt-1 text-lg font-serif font-bold`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wide text-slate-500">Kicker
          <input className={`${input} mt-1`} value={body.kicker ?? ''} onChange={(e) => setBody((b) => ({ ...b, kicker: e.target.value || undefined }))} />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wide text-slate-500">Introduction
          <textarea className={`${input} mt-1 min-h-[70px]`} value={body.intro ?? ''} onChange={(e) => setBody((b) => ({ ...b, intro: e.target.value || undefined }))} />
        </label>
      </section>

      {body.sections.map((s, i) => (
        <section key={s.id} aria-label={`Section ${i + 1}`} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <input aria-label={`Section ${i + 1} title`} className={`${input} font-serif text-base font-bold`} value={s.title} onChange={(e) => setSection(i, { title: e.target.value })} />
            <button type="button" className={iconBtn} disabled={i === 0} aria-label={`Move section ${i + 1} up`} onClick={() => setSections((x) => move(x, i, -1))}><ArrowUp className="h-4 w-4" /></button>
            <button type="button" className={iconBtn} disabled={i === body.sections.length - 1} aria-label={`Move section ${i + 1} down`} onClick={() => setSections((x) => move(x, i, 1))}><ArrowDown className="h-4 w-4" /></button>
            <button type="button" className={iconBtn} aria-label={`Delete section ${i + 1}`} onClick={() => { if (window.confirm(`Delete "${s.title}"?`)) setSections((x) => x.filter((_, k) => k !== i)); }}><Trash2 className="h-4 w-4" /></button>
          </div>
          {s.blocks.map((b, j) => (
            <div key={j} className="rounded-xl border border-slate-100 p-3">
              <div className="mb-2 flex items-center gap-1 text-xs font-semibold text-slate-500">
                <span className="me-auto">{BLOCK_LABEL[b.type]}</span>
                <button type="button" className={iconBtn} disabled={j === 0} aria-label={`Move block ${j + 1} up`} onClick={() => setSection(i, { blocks: move(s.blocks, j, -1) })}><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" className={iconBtn} disabled={j === s.blocks.length - 1} aria-label={`Move block ${j + 1} down`} onClick={() => setSection(i, { blocks: move(s.blocks, j, 1) })}><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" className={iconBtn} aria-label={`Delete block ${j + 1}`} onClick={() => setSection(i, { blocks: s.blocks.filter((_, k) => k !== j) })}><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              <BlockEditor block={b} label={`Section ${i + 1}, ${BLOCK_LABEL[b.type]} ${j + 1}`} onChange={(nb) => setSection(i, { blocks: s.blocks.map((x, k) => (k === j ? nb : x)) })} />
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {(Object.keys(BLANK) as DocBlock['type'][]).map((t) => (
              <button key={t} type="button" onClick={() => setSection(i, { blocks: [...s.blocks, BLANK[t]()] })} className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-gold">
                <Plus className="h-3 w-3" aria-hidden="true" />{BLOCK_LABEL[t]}
              </button>
            ))}
          </div>
        </section>
      ))}
      <button type="button" onClick={() => setSections((x) => [...x, { id: newSectionId(x), title: `${x.length + 1}. New section`, blocks: [BLANK.p()] }])} className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-gold">
        <Plus className="h-4 w-4" aria-hidden="true" />Add a section
      </button>
    </form>
  );
};
