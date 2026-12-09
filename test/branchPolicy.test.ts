// MSJ-290: branch and PR conventions (scripts/branch-policy.mjs) and the merged-branch cleanup rules.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkPullRequest, classifyBranches } from '../scripts/branch-policy.mjs';

const ok = (pr: Parameters<typeof checkPullRequest>[0]) => expect(checkPullRequest(pr)).toEqual([]);
const fails = (pr: Parameters<typeof checkPullRequest>[0], re: RegExp) =>
  expect(checkPullRequest(pr).join('\n')).toMatch(re);

describe('checkPullRequest (MSJ-290)', () => {
  it('accepts the documented branch names with a Jira title', () => {
    ok({ head: 'feat/MSJ-290-branch-policy', base: 'preprod', title: 'MSJ-290: branch policy' });
    ok({ head: 'fix/msj-368-history-50', base: 'master', title: 'MSJ-368 repair history' });
    ok({ head: 'chore/MSJ-12', base: 'preprod', title: 'MSJ-12 bump' });
    ok({ head: 'hotfix/MSJ-7-csp', base: 'master', title: 'MSJ-7: CSP' });
    ok({ head: 'feat/MSJ-1-x', base: 'preprod', title: 'Revert "MSJ-1: x"' });
  });

  it('accepts agent-session and Dependabot branches', () => {
    ok({ head: 'claude/project-thread-mgusd5', base: 'preprod', title: 'MSJ-290: repo workflow' });
    ok({ head: 'dependabot/npm_and_yarn/vite-7', base: 'preprod', title: 'chore(deps): bump vite', author: 'dependabot[bot]' });
  });

  it('rejects a branch outside the convention', () => {
    fails({ head: 'feature/msj-420-tracker', base: 'preprod', title: 'MSJ-420 x' }, /does not follow the convention/);
    fails({ head: 'msj-374-offers-rebased', base: 'preprod', title: 'MSJ-374 x' }, /does not follow the convention/);
    fails({ head: 'feat/no-key', base: 'preprod', title: 'MSJ-1 x' }, /does not follow the convention/);
  });

  it('rejects a title without the leading Jira key', () => {
    fails({ head: 'feat/MSJ-455-card', base: 'preprod', title: 'UI/UX: shared card (MSJ-455)' }, /must start with the Jira key/);
  });

  it('rejects bundling preprod into master and the retired main line', () => {
    fails({ head: 'preprod', base: 'master', title: 'MSJ-1 release' }, /promotes every feature at once/);
    fails({ head: 'main', base: 'preprod', title: 'MSJ-1 port' }, /retired line/);
  });

  it('sends hotfixes to master only', () => {
    fails({ head: 'hotfix/MSJ-7-csp', base: 'preprod', title: 'MSJ-7 CSP' }, /goes into `master`/);
  });
});

describe('classifyBranches (MSJ-290)', () => {
  const pulls = [
    { head: 'claude/a', sha: 'a1', state: 'closed' as const, merged: true, number: 130 },
    { head: 'claude/b', sha: 'b0', state: 'closed' as const, merged: true, number: 120 },
    { head: 'claude/b', sha: 'b1', state: 'open' as const, merged: false, number: 134 },
    { head: 'feat/MSJ-1-x', sha: 'x1', state: 'closed' as const, merged: false, number: 114 },
    { head: 'claude/c', sha: 'c0', state: 'closed' as const, merged: true, number: 90 },
  ];
  const res = classifyBranches(
    [
      { name: 'master', sha: 'm', mergedInto: [] },
      { name: 'main', sha: 'old', mergedInto: [] },
      { name: 'release/v1.0.1', sha: 'r', mergedInto: ['master'] },
      { name: 'claude/a', sha: 'a1', mergedInto: [] },
      { name: 'claude/b', sha: 'b1', mergedInto: [] },
      { name: 'claude/c', sha: 'c9', mergedInto: [] },
      { name: 'feat/MSJ-2-y', sha: 'y', mergedInto: ['preprod'] },
      { name: 'feat/MSJ-1-x', sha: 'x1', mergedInto: [] },
      { name: 'audit/z', sha: 'z', mergedInto: [] },
    ],
    pulls,
  );
  const names = (k: 'prune' | 'keep' | 'review') => res[k].map((b) => b.name).sort();

  it('prunes only branches whose last commit is merged', () => {
    expect(names('prune')).toEqual(['claude/a', 'feat/MSJ-2-y']);
  });
  it('keeps protected, release, legacy and open-PR branches', () => {
    expect(names('keep')).toEqual(['claude/b', 'main', 'master', 'release/v1.0.1']);
  });
  it('leaves closed-unmerged, no-PR and changed-after-merge branches to the owner', () => {
    expect(names('review')).toEqual(['audit/z', 'claude/c', 'feat/MSJ-1-x']);
  });
});

describe('repo wiring (MSJ-290)', () => {
  it('rulesets require the CI, branch-policy and feature-gate checks on both protected branches', () => {
    for (const b of ['master', 'preprod']) {
      const rs = JSON.parse(readFileSync(`.github/rulesets/${b}.json`, 'utf8'));
      expect(rs.conditions.ref_name.include).toEqual([`refs/heads/${b}`]);
      const types = rs.rules.map((r: { type: string }) => r.type);
      expect(types).toEqual(expect.arrayContaining(['deletion', 'non_fast_forward', 'pull_request', 'required_status_checks']));
      const checks = rs.rules
        .find((r: { type: string }) => r.type === 'required_status_checks')
        .parameters.required_status_checks.map((c: { context: string }) => c.context);
      expect(checks.sort()).toEqual(['Branch policy', 'Feature gate', 'database', 'test']);
    }
  });
  it('the check names in the rulesets exist in the workflows', () => {
    expect(readFileSync('.github/workflows/ci.yml', 'utf8')).toMatch(/^  test:\n[\s\S]*^  database:/m);
    expect(readFileSync('.github/workflows/branch-policy.yml', 'utf8')).toMatch(/name: Branch policy\n\s+runs-on/);
    expect(readFileSync('.github/workflows/feature-gate.yml', 'utf8')).toMatch(/name: Feature gate\n\s+runs-on/);
  });
});
