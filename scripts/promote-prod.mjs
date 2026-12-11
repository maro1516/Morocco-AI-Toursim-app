#!/usr/bin/env node
// Automatic promotion to production (MSJ-368 follow-up, ADR-016).
// Lists every pull request merged into `preprod`, checks whether its work is already on `master` (production)
// and, for each one that is not, opens (or reuses) a pull request from that feature into `master`, then turns on
// auto-merge. One PR per feature, as docs/runbooks/promotion.md requires: never preprod -> master.
// The owner's gates stay: the required review on `master` (if set) and the `production` environment approval
// that `Deploy production` waits for. Auto-merge only merges once those pass.
//
//   node scripts/promote-prod.mjs           needs GITHUB_REPOSITORY and GH_TOKEN; reads APPLY, AUTO_MERGE,
//                                           CAN_OPEN (true when GH_TOKEN is the PROMOTION_TOKEN secret), SINCE
// Without APPLY=true or without CAN_OPEN it only reports (job summary). A PR opened with the default
// GITHUB_TOKEN would run no checks and its merge would not start `Deploy production`, hence the separate token.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

/**
 * Decides which merged preprod PRs still have to reach production.
 * @param {{number:number,title:string,headRef:string,headSha:string,mergedAt:string}[]} preprod merged PRs into preprod
 * @param {{number:number,headRef:string,headSha:string,mergedAt:string|null,state:string}[]} master PRs into master (any state)
 * @param {(sha:string)=>boolean} onMaster true when the commit is an ancestor of origin/master
 * @param {(p:object)=>boolean} [changeOnMaster] true when the PR's change is already in master's files
 *   (cherry-picked or re-applied by another PR), see linesOnMaster below
 */
export function classifyPulls(preprod, master, onMaster, changeOnMaster = () => false) {
  const out = { inProd: [], pending: [], skipped: [] };
  for (const p of preprod) {
    if (p.headRef === 'master' || p.headRef === 'main' || p.headRef.startsWith('release')) {
      out.skipped.push({ ...p, why: `sync from ${p.headRef}` });
      continue;
    }
    const twin = master.find(
      (m) => m.mergedAt && (m.headSha === p.headSha || (m.headRef === p.headRef && m.mergedAt >= p.mergedAt)),
    );
    if (onMaster(p.headSha)) out.inProd.push({ ...p, why: 'commits on master' });
    else if (twin) out.inProd.push({ ...p, why: `promoted by #${twin.number}` });
    else if (changeOnMaster(p)) out.inProd.push({ ...p, why: 'change already in master files' });
    else {
      const open = master.find((m) => m.state === 'open' && (m.headSha === p.headSha || m.headRef === p.headRef));
      out.pending.push({ ...p, openPr: open?.number ?? null });
    }
  }
  return out;
}

// Generated files whose date line differs between branches without any feature behind it.
const GENERATED = new Set(['docs/content-gaps.md']);

/**
 * True when every line a PR added that is still in preprod is also in master's version of the same file.
 * Promotions are cherry-picks (docs/runbooks/promotion.md), so the merged commits are often not ancestors of
 * master although their change is live; without this, the report listed 31 PRs "not on production" on
 * 2026-12-11 when only 2 were. Lines a later preprod PR removed again are ignored.
 * @param {Map<string,string[]>} added file -> lines the PR added (trimmed, non-empty)
 * @param {(ref:string, file:string)=>string|null} read file content at a ref, null when absent
 */
export function linesOnMaster(added, read) {
  for (const [file, lines] of added) {
    if (GENERATED.has(file) || !lines.length) continue;
    const set = (ref) => new Set((read(ref, file) ?? '').split('\n').map((l) => l.trim()).filter(Boolean));
    const preprod = set('origin/preprod');
    const master = set('origin/master');
    if (lines.some((l) => preprod.has(l) && !master.has(l))) return false;
  }
  return true;
}

function addedLines(mergeSha) {
  const out = new Map();
  let file = null;
  const diff = execFileSync('git', ['diff', '-U0', '--no-color', `${mergeSha}^1`, mergeSha], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line === '+++ /dev/null' ? null : line.slice(6);
      if (file && !out.has(file)) out.set(file, []);
    } else if (file && line.startsWith('+') && line.slice(1).trim()) out.get(file).push(line.slice(1).trim());
  }
  return out;
}

function readAt(ref, file) {
  try {
    return execFileSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

function changeOnMaster(p) {
  if (!p.mergeSha) return false;
  try {
    return linesOnMaster(addedLines(p.mergeSha), readAt);
  } catch {
    return false; // merge commit unknown here: keep it listed
  }
}

const repo = process.env.GITHUB_REPOSITORY;
const token = process.env.GH_TOKEN;
const apply = process.env.APPLY === 'true';
const canOpen = process.env.CAN_OPEN === 'true';
const autoMerge = (process.env.AUTO_MERGE ?? 'true') !== 'false';
const since = process.env.SINCE || '';

async function api(path, init = {}) {
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (res.status === 404 && init.allow404) return null;
  if (!res.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return res.status === 204 ? null : res.json();
}

async function pulls(base, state) {
  const all = [];
  for (let page = 1; page <= 30; page++) {
    const rows = await api(`/pulls?base=${base}&state=${state}&per_page=100&page=${page}&sort=created&direction=desc`);
    all.push(...rows);
    if (rows.length < 100) break;
  }
  return all.map((p) => ({
    number: p.number,
    title: p.title,
    headRef: p.head.ref,
    headSha: p.head.sha,
    mergeSha: p.merge_commit_sha,
    mergedAt: p.merged_at,
    state: p.state,
    fromFork: p.head.repo?.full_name !== repo,
  }));
}

function isAncestor(sha) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', sha, 'origin/master'], { stdio: 'ignore' });
    return true;
  } catch {
    return false; // not an ancestor, or the commit is unknown here (e.g. squash-merged and branch deleted)
  }
}

function sh(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8', env: { ...process.env, GH_TOKEN: token } }).trim();
}

async function headFor(p) {
  // Reuse the feature branch when it still points at the merged commit; otherwise recreate it at that commit.
  const ref = await api(`/git/ref/heads/${encodeURIComponent(p.headRef)}`, { allow404: true });
  if (ref?.object?.sha === p.headSha) return p.headRef;
  const name = ref ? `claude/promote-pr-${p.number}` : p.headRef;
  const taken = name !== p.headRef && (await api(`/git/ref/heads/${encodeURIComponent(name)}`, { allow404: true }));
  if (!taken) await api('/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${name}`, sha: p.headSha }) });
  return name;
}

async function main() {
  if (!repo || !token) {
    console.error('GITHUB_REPOSITORY and GH_TOKEN are required');
    process.exit(2);
  }
  const preprod = (await pulls('preprod', 'closed')).filter((p) => p.mergedAt && !p.fromFork && (!since || p.mergedAt >= since));
  const master = await pulls('master', 'all');
  const result = classifyPulls(preprod, master, isAncestor, changeOnMaster);
  const lines = [];
  for (const p of result.pending) {
    let note = p.openPr ? `promotion PR #${p.openPr} already open` : 'not on production';
    if (apply && canOpen) {
      let number = p.openPr;
      if (!number) {
        const head = await headFor(p);
        const pr = await api('/pulls', {
          method: 'POST',
          body: JSON.stringify({
            title: p.title,
            head,
            base: 'master',
            body: `Promotes #${p.number} to production (opened by the \`Promote to production\` workflow).\n\n` +
              'Merging deploys moroccoaitour.com and applies its Supabase migrations (`Deploy production`).',
          }),
        });
        number = pr.number;
        note = `opened promotion PR #${number}`;
      }
      if (autoMerge) {
        try {
          sh('gh', ['pr', 'merge', String(number), '--repo', repo, '--auto', '--merge']);
          note += ', auto-merge on';
        } catch (e) {
          note += `, auto-merge not set (${String(e.message).split('\n')[0]})`;
        }
      }
    }
    lines.push(`| #${p.number} | ${p.title.replace(/\|/g, '/')} | ${note} |`);
    console.log(`#${p.number} ${p.title}: ${note}`);
  }
  const summary =
    `### Promotion to production\n\n${preprod.length} PRs merged into preprod · ${result.inProd.length} already on ` +
    `production · ${result.pending.length} to promote · ${result.skipped.length} sync PRs skipped\n\n` +
    (lines.length ? `| PR | Title | Status |\n|---|---|---|\n${lines.join('\n')}\n` : 'Everything merged into preprod is on production.\n') +
    (result.pending.length && !(apply && canOpen)
      ? '\nReport only: ' + (canOpen ? 'run with apply ticked.' : 'secret PROMOTION_TOKEN is missing (see docs/runbooks/promotion.md).') + '\n'
      : '');
  console.log(`\n${summary}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (result.pending.length && !canOpen) {
    console.log('::warning::PROMOTION_TOKEN is missing: PRs not on production were listed, none was opened.');
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
