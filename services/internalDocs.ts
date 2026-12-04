// Internal documents (business plan): read, save with a stale-copy check, version history (MSJ-292).
// Access is decided by RLS: business_plan.read to read, business_plan.edit to save and see history.
import { supabase } from './supabaseClient';

export type DocBlock =
  | { type: 'p'; text: string }
  | { type: 'list'; items: { label?: string; text: string }[] }
  | { type: 'checklist'; items: { text: string; done: boolean }[] }
  | { type: 'table'; head: string[]; rows: string[][] };
export interface DocSection { id: string; title: string; blocks: DocBlock[] }
export interface InternalDocBody { kicker?: string; intro?: string; sections: DocSection[] }
export interface InternalDoc { slug: string; title: string; body: InternalDocBody; updatedAt: string }
export interface DocVersion { id: number; title: string; body: InternalDocBody; savedAt: string }

/** null when the row is not visible to this account (RLS). */
export async function loadInternalDoc(slug: string): Promise<InternalDoc | null> {
  const { data, error } = await supabase.from('internal_documents').select('slug,title,body,updated_at').eq('slug', slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { slug: data.slug ?? slug, title: data.title, body: data.body as InternalDocBody, updatedAt: data.updated_at } : null;
}

/** Saves and returns the new version stamp. Throws a readable message (stale copy, bad format, not allowed). */
export async function saveInternalDoc(slug: string, title: string, body: InternalDocBody, expectedUpdatedAt: string): Promise<string> {
  const { data, error } = await supabase.rpc('save_internal_document', {
    p_slug: slug, p_title: title, p_body: body, p_expected_updated_at: expectedUpdatedAt,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function loadDocVersions(slug: string, limit = 20): Promise<DocVersion[]> {
  const { data, error } = await supabase.from('internal_document_versions').select('id,title,body,saved_at')
    .eq('slug', slug).order('id', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map((v: { id: number; title: string; body: InternalDocBody; saved_at: string }) => ({ id: v.id, title: v.title, body: v.body, savedAt: v.saved_at }));
}

/** Same rules as private.valid_internal_doc in migration 029, so the editor can say what is wrong before saving. */
export function docProblems(title: string, body: InternalDocBody): string[] {
  const out: string[] = [];
  if (title.trim().length < 3 || title.trim().length > 200) out.push('Title: 3 to 200 characters.');
  const ids = new Set<string>();
  body.sections.forEach((s, i) => {
    const n = i + 1;
    if (!s.title.trim()) out.push(`Section ${n} needs a title.`);
    if (!/^[a-z0-9-]{1,60}$/.test(s.id)) out.push(`Section ${n} has an invalid id.`);
    if (ids.has(s.id)) out.push(`Section ${n} repeats the id ${s.id}.`);
    ids.add(s.id);
    s.blocks.forEach((b) => {
      if (b.type === 'table' && (b.head.length < 1 || b.head.length > 8)) out.push(`Section ${n}: a table needs 1 to 8 columns.`);
    });
  });
  if (JSON.stringify(body).length > 200000) out.push('The document is too long.');
  return out;
}

export function newSectionId(existing: DocSection[]): string {
  let n = existing.length + 1;
  while (existing.some((s) => s.id === `s-${n}`)) n++;
  return `s-${n}`;
}
