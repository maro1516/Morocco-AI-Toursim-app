import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Circle, Lock, Pencil } from 'lucide-react';
import { loadInternalDoc, type DocBlock as Block, type InternalDoc, type InternalDocBody } from '../services/internalDocs';
import { useAuth } from '../hooks/useAuth';
import { can } from '../services/iam';
import { BusinessPlanEditor } from './BusinessPlanEditor';

// Internal page (admin only, MSJ-291/292): the business model (ADR-010) and the functional specification.
// The text is NOT in the JavaScript bundle: it lives in public.internal_documents, readable only with the
// IAM permission business_plan.read (RLS). A visitor who forces this screen open gets nothing back.

export type BusinessPlanDoc = InternalDocBody;

const Section: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section aria-labelledby={id} className="rounded-3xl border border-slate-100 bg-white p-6 md:p-8">
    <h2 id={id} className="text-xl md:text-2xl font-serif font-bold text-slate-900">{title}</h2>
    <div className="mt-4 space-y-3 text-sm md:text-base leading-relaxed text-slate-700">{children}</div>
  </section>
);

const Table: React.FC<{ head: string[]; rows: string[][] }> = ({ head, rows }) => (
  <div className="overflow-x-auto rounded-2xl border border-slate-100">
    <table className="w-full text-start text-sm">
      <thead className="bg-slate-50 text-slate-500"><tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-2.5 text-start font-semibold">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r, ri) => <tr key={ri}>{r.map((c, i) => <td key={i} className={`px-4 py-2.5 align-top ${i === 0 ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

export const DocBlock: React.FC<{ block: Block }> = ({ block }) => {
  switch (block.type) {
    case 'p': return <p>{block.text}</p>;
    case 'table': return <Table head={block.head} rows={block.rows} />;
    case 'list': return (
      <ul className="list-disc space-y-1.5 ps-5">
        {block.items.map((x, i) => <li key={i}>{x.label && <strong>{x.label} </strong>}{x.text}</li>)}
      </ul>
    );
    case 'checklist': return (
      <ul className="space-y-2">
        {block.items.map(({ text, done }) => (
          <li key={text} className="flex gap-2">
            {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cedar" aria-label="Done" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-label="To do" />}
            <span>{text}</span>
          </li>
        ))}
      </ul>
    );
    default: return null;
  }
};

type State = { status: 'loading' } | { status: 'denied' } | { status: 'error'; message: string } | { status: 'ready'; doc: InternalDoc };

export const BusinessPlanPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const mayEdit = can(currentUser, 'business_plan.edit');

  useEffect(() => {
    let live = true;
    loadInternalDoc('business-plan')
      .then((doc) => { if (live) setState(doc ? { status: 'ready', doc } : { status: 'denied' }); }) // RLS: no row without business_plan.read
      .catch((e) => { if (live) setState({ status: 'error', message: (e as Error).message }); });
    return () => { live = false; };
  }, []);

  if (state.status === 'loading') {
    return <div className="max-w-5xl mx-auto px-4 py-16 text-slate-500" role="status">Loading the business plan…</div>;
  }
  if (state.status === 'denied' || state.status === 'error') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center" role="alert">
        <Lock className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">{state.status === 'denied' ? 'Admin only' : 'Could not load the business plan'}</h1>
        <p className="mt-2 text-slate-600">{state.status === 'denied' ? 'This internal document is available to the platform admin only.' : state.message}</p>
      </div>
    );
  }

  const { doc: current } = state;
  if (editing && mayEdit) {
    return <BusinessPlanEditor doc={current} onCancel={() => setEditing(false)} onSaved={(doc) => { setState({ status: 'ready', doc }); setEditing(false); setSaved(true); }} />;
  }
  const { body: doc, title, updatedAt } = current;
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-6">
      <header>
        <div className="flex items-start gap-3">
          <p className="me-auto text-[11px] font-bold uppercase tracking-[0.2em] text-gold-deep flex items-center gap-2"><BookOpen className="w-4 h-4" aria-hidden="true" />{doc.kicker ?? 'Internal'}</p>
          {mayEdit && (
            <button type="button" onClick={() => { setSaved(false); setEditing(true); }} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <Pencil className="h-4 w-4" aria-hidden="true" />Edit
            </button>
          )}
        </div>
        <h1 className="mt-2 text-3xl md:text-4xl font-serif font-bold text-slate-900">{title}</h1>
        {doc.intro && <p className="mt-3 max-w-3xl text-slate-600">{doc.intro}</p>}
        <p className="mt-2 text-xs text-slate-400">Admin only · last updated {new Date(updatedAt).toLocaleDateString()}</p>
        {saved && <p role="status" className="mt-2 text-sm font-semibold text-cedar">Saved. The previous version is kept in History.</p>}
      </header>
      {doc.sections.map((s) => (
        <Section key={s.id} id={s.id} title={s.title}>
          {s.blocks.map((b, i) => <DocBlock key={i} block={b} />)}
        </Section>
      ))}
    </div>
  );
};
