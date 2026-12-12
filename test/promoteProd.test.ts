// ADR-016: which PRs merged into preprod still have to reach production (scripts/promote-prod.mjs).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { classifyPulls, linesOnMaster } from '../scripts/promote-prod.mjs';

const pr = (number: number, headRef: string, headSha: string, mergedAt = '2026-12-10T10:00:00Z') => ({
  number, title: `MSJ-${number}: feature`, headRef, headSha, mergedAt,
});

describe('classifyPulls', () => {
  it('counts a PR whose commits are on master as in production', () => {
    const r = classifyPulls([pr(1, 'feat/MSJ-1-a', 'aaa')], [], (sha) => sha === 'aaa');
    expect(r.inProd.map((p) => p.number)).toEqual([1]);
    expect(r.pending).toEqual([]);
  });

  it('counts a PR promoted by a merged master PR from the same branch or commit', () => {
    const master = [
      { number: 10, headRef: 'feat/MSJ-2-b', headSha: 'zzz', mergedAt: '2026-12-11T09:00:00Z', state: 'closed' },
      { number: 11, headRef: 'other', headSha: 'ccc', mergedAt: '2026-12-11T09:00:00Z', state: 'closed' },
    ];
    const r = classifyPulls([pr(2, 'feat/MSJ-2-b', 'bbb'), pr(3, 'feat/MSJ-3-c', 'ccc')], master, () => false);
    expect(r.inProd.map((p) => [p.number, p.why])).toEqual([[2, 'promoted by #10'], [3, 'promoted by #11']]);
  });

  it('does not count a master PR merged before the preprod merge from the same branch', () => {
    const master = [{ number: 10, headRef: 'feat/MSJ-4-d', headSha: 'old', mergedAt: '2026-12-01T00:00:00Z', state: 'closed' }];
    const r = classifyPulls([pr(4, 'feat/MSJ-4-d', 'new')], master, () => false);
    expect(r.pending.map((p) => p.number)).toEqual([4]);
  });

  it('lists the PRs to promote and reuses an open promotion PR', () => {
    const master = [{ number: 20, headRef: 'feat/MSJ-5-e', headSha: 'eee', mergedAt: null, state: 'open' }];
    const r = classifyPulls([pr(5, 'feat/MSJ-5-e', 'eee'), pr(6, 'feat/MSJ-6-f', 'fff')], master, () => false);
    expect(r.pending.map((p) => [p.number, p.openPr])).toEqual([[5, 20], [6, null]]);
  });

  it('counts a cherry-picked PR as in production when its change is in master (2026-12-11: 31 listed, 2 real)', () => {
    const r = classifyPulls([pr(12, 'feat/MSJ-12-l', 'lll'), pr(13, 'feat/MSJ-13-m', 'mmm')], [], () => false, (p) => p.number === 12);
    expect(r.inProd.map((p) => [p.number, p.why])).toEqual([[12, 'change already in master files']]);
    expect(r.pending.map((p) => p.number)).toEqual([13]);
  });

  it('skips sync PRs from master, main and release branches', () => {
    const r = classifyPulls([pr(7, 'master', 'x'), pr(8, 'main', 'y'), pr(9, 'release/v1.0.1', 'z')], [], () => false);
    expect(r.skipped).toHaveLength(3);
    expect(r.pending).toEqual([]);
  });
});

describe('linesOnMaster', () => {
  const files: Record<string, Record<string, string>> = {
    'origin/preprod': { 'a.ts': 'one\ntwo\nthree', 'b.md': 'kept\nnew line', 'docs/content-gaps.md': 'Generated on 12-11' },
    'origin/master': { 'a.ts': 'one\n  two\nthree', 'b.md': 'kept', 'docs/content-gaps.md': 'Generated on 12-08' },
  };
  const read = (ref: string, file: string) => files[ref][file] ?? null;

  it('is true when every added line still in preprod is in master', () => {
    expect(linesOnMaster(new Map([['a.ts', ['two', 'three']]]), read)).toBe(true);
  });

  it('is false when an added line is in preprod but not in master', () => {
    expect(linesOnMaster(new Map([['b.md', ['new line']]]), read)).toBe(false);
  });

  it('ignores lines a later PR removed and generated files', () => {
    expect(linesOnMaster(new Map([['a.ts', ['gone later']], ['docs/content-gaps.md', ['Generated on 12-11']]]), read)).toBe(true);
  });
});

describe('workflows (ADR-016)', () => {
  it('promotes one feature at a time, never preprod -> master', () => {
    const s = readFileSync('scripts/promote-prod.mjs', 'utf8');
    expect(s).toMatch(/base: 'master'/);
    expect(s).not.toMatch(/head: 'preprod'/);
  });

  it('applies production migrations only after the history check, inside the approved production job', () => {
    const y = readFileSync('.github/workflows/deploy-prod.yml', 'utf8');
    const check = y.indexOf('check-migrations.mjs --project "$SUPABASE_PROJECT" --allow-new');
    const push = y.indexOf('supabase db push --password');
    const hosting = y.indexOf('deploy --only hosting');
    expect(check).toBeGreaterThan(0);
    expect(push).toBeGreaterThan(check);
    expect(hosting).toBeGreaterThan(push);
    expect(y).toMatch(/environment:\n\s+name: production/);
  });
});
