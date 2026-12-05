import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

// MSJ-306: the UX definition of done stays in the PR template, the frontend agent and CONTRIBUTING.md.
const template = fs.readFileSync('.github/pull_request_template.md', 'utf8');
const agent = fs.readFileSync('.claude/agents/frontend-engineer.md', 'utf8');
const contributing = fs.readFileSync('CONTRIBUTING.md', 'utf8');

describe('UX definition of done (MSJ-306)', () => {
  it.each([
    ['screenshot sizes', /390×844.*1366×850/s],
    ['Norman checklist', /don-norman-principles-audit/],
    ['three languages', /EN, FR and AR/],
    ['tap targets', /≥ 44 px/],
    ['axe', /axe/],
    ['no invented numbers', /services\/pricing\.ts/],
    ['request wording', /Total due/],
  ])('PR template covers %s', (_name, re) => {
    expect(template).toMatch(re);
  });

  it('frontend-engineer agent and CONTRIBUTING.md point to it', () => {
    expect(agent).toMatch(/UX definition of done \(MSJ-306\)/);
    expect(contributing).toMatch(/UX definition of done/);
  });
});
