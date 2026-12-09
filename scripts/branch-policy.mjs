#!/usr/bin/env node
// MSJ-290: branch and PR conventions, checked on every pull request (.github/workflows/branch-policy.yml).
// GitHub settings (rulesets) make this check required; the rules themselves live here so they are tested.
//
//   node scripts/branch-policy.mjs check   reads HEAD_REF, BASE_REF, PR_TITLE, PR_AUTHOR from the environment
//   node scripts/branch-policy.mjs prune [--delete]
//                                          lists (or deletes) branches whose work is merged; needs GITHUB_TOKEN
//                                          and GITHUB_REPOSITORY. Without --delete nothing is changed.

export const PROTECTED = ['master', 'preprod'];
// Kept forever: rollback points and the legacy line (its fate is an owner decision, MSJ-290).
export const KEEP = [/^master$/, /^preprod$/, /^main$/, /^release[/-]/];

// feat/MSJ-290-short-name · hotfix/MSJ-12-… (lower-case key accepted: feat/msj-368-history-50)
const HUMAN_BRANCH = /^(feat|fix|chore|docs|hotfix)\/MSJ-\d+(-[a-z0-9._-]+)?$/i;
// Automation that cannot pick its branch name: agent sessions (claude/…) and Dependabot.
const BOT_BRANCH = /^(claude|dependabot)\//;
const TITLE = /^(Revert ")?MSJ-\d+\b/;

/** Returns the list of broken rules (empty = the PR follows the conventions). */
export function checkPullRequest({ head, base, title = '', author = '' }) {
  const errors = [];
  const isDependabot = head.startsWith('dependabot/') || author === 'dependabot[bot]';

  if (PROTECTED.includes(head) && base === 'master') {
    errors.push(
      `\`${head}\` → \`master\` promotes every feature at once. Open the PR from the feature branch instead ` +
        '(docs/runbooks/promotion.md).',
    );
  } else if (head === 'main') {
    errors.push('`main` is the retired line (no common history with `master`); port the commits to a feature branch.');
  } else if (!HUMAN_BRANCH.test(head) && !BOT_BRANCH.test(head)) {
    errors.push(
      `Branch \`${head}\` does not follow the convention: feat/, fix/, chore/, docs/ or hotfix/ + Jira key, ` +
        'e.g. `feat/MSJ-290-branch-policy` (CONTRIBUTING.md).',
    );
  }

  if (head.startsWith('hotfix/') && base !== 'master') {
    errors.push('A `hotfix/` branch goes into `master` (then merge `master` back into `preprod`).');
  }

  if (!isDependabot && !TITLE.test(title)) {
    errors.push(`PR title must start with the Jira key, e.g. "MSJ-290: branch policy" (got "${title}").`);
  }
  return errors;
}

/**
 * Decides which branches can go. A branch is pruned only when its last commit is already in a protected branch,
 * or is exactly the head of a merged PR (squash merges leave no ancestry). Open PRs and KEEP branches stay.
 * @param {{name: string, sha: string, mergedInto: string[]}[]} branches mergedInto = protected branches containing sha
 * @param {{head: string, sha: string, state: 'open'|'closed', merged: boolean, number: number}[]} pulls
 */
export function classifyBranches(branches, pulls) {
  const out = { prune: [], keep: [], review: [] };
  for (const b of branches) {
    if (KEEP.some((re) => re.test(b.name))) {
      out.keep.push({ name: b.name, why: 'protected, rollback point or legacy line' });
      continue;
    }
    const mine = pulls.filter((p) => p.head === b.name);
    const open = mine.find((p) => p.state === 'open');
    if (open) {
      out.keep.push({ name: b.name, why: `open PR #${open.number}` });
      continue;
    }
    if (b.mergedInto.length) {
      out.prune.push({ name: b.name, why: `already in ${b.mergedInto.join(' and ')}` });
      continue;
    }
    const merged = mine.find((p) => p.merged && p.sha === b.sha);
    if (merged) {
      out.prune.push({ name: b.name, why: `head of merged PR #${merged.number}` });
      continue;
    }
    const closed = mine.find((p) => p.state === 'closed' && !p.merged);
    out.review.push({
      name: b.name,
      why: closed ? `PR #${closed.number} closed without merge` : mine.length ? 'commits after the merged PR' : 'no PR',
    });
  }
  return out;
}

async function gh(path, init = {}) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
    },
  });
  if (!res.ok && res.status !== 404) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function all(path) {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

async function prune(doDelete) {
  const raw = await all('/branches');
  const pulls = (await all('/pulls?state=all')).map((p) => ({
    head: p.head.ref,
    sha: p.head.sha,
    state: p.state,
    merged: p.merged_at !== null,
    number: p.number,
  }));
  const branches = [];
  for (const b of raw) {
    const mergedInto = [];
    if (!PROTECTED.includes(b.name)) {
      for (const base of PROTECTED) {
        const cmp = await gh(`/compare/${base}...${b.commit.sha}`);
        if (cmp && (cmp.status === 'behind' || cmp.status === 'identical')) mergedInto.push(base);
      }
    }
    branches.push({ name: b.name, sha: b.commit.sha, mergedInto });
  }
  const res = classifyBranches(branches, pulls);
  const line = (x) => `- \`${x.name}\`: ${x.why}`;
  const report = [
    `## Branch cleanup (${doDelete ? 'deleted' : 'dry run'})`,
    `### ${doDelete ? 'Deleted' : 'Would delete'} (${res.prune.length})`,
    ...res.prune.map(line),
    `### Needs an owner decision (${res.review.length})`,
    ...res.review.map(line),
    `### Kept (${res.keep.length})`,
    ...res.keep.map(line),
  ].join('\n');
  if (doDelete) {
    for (const b of res.prune) await gh(`/git/refs/heads/${encodeURIComponent(b.name)}`, { method: 'DELETE' });
  }
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
  }
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const [cmd, flag] = process.argv.slice(2);
  if (cmd === 'check') {
    const errors = checkPullRequest({
      head: process.env.HEAD_REF ?? '',
      base: process.env.BASE_REF ?? '',
      title: process.env.PR_TITLE ?? '',
      author: process.env.PR_AUTHOR ?? '',
    });
    for (const e of errors) console.log(`::error::${e}`);
    if (errors.length) process.exit(1);
    console.log('Branch policy: OK');
  } else if (cmd === 'prune') {
    prune(flag === '--delete').catch((e) => {
      console.error(e);
      process.exit(1);
    });
  } else {
    console.error('usage: branch-policy.mjs check | prune [--delete]');
    process.exit(2);
  }
}
