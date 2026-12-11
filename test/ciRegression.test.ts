import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Failure library (MSJ-296): the CI of feat/MSJ-291 broke twice, on 2026-12-04.
// 1. database job: `apt-get install postgresql-16` without the PGDG source -> "Unable to locate package", exit 100.
// 2. e2e journey 9 clicked "View as a profile" as a visitor, which MSJ-291 hides -> 30 s click timeout.
// These cases keep both fixes from silently coming back.
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const e2e = readFileSync('scripts/e2e.mjs', 'utf8');

describe('CI regression cases (MSJ-296)', () => {
  it('database job uses the runner Postgres 16 and installs it only from the PGDG source', () => {
    const job = ci.slice(ci.indexOf('\n  database:'));
    expect(job).toContain('/usr/lib/postgresql/16/bin/initdb');
    const install = job.indexOf('apt-get install -y -qq postgresql-16');
    if (install >= 0) {
      const before = job.slice(0, install);
      expect(before).toMatch(/if \[ ! -x \/usr\/lib\/postgresql\/16\/bin\/initdb \]/);
      expect(before).toContain('apt.postgresql.org');
    }
  });

  it('database job replays the IAM rules of MSJ-291', () => {
    expect(ci).toContain('supabase/tests/iam_msj291_test.sql');
  });

  it('e2e journey 9 checks the visitor side of MSJ-291 and never opens a demo profile', () => {
    const start = e2e.indexOf("await journey('9 ");
    expect(start).toBeGreaterThan(0);
    const body = e2e.slice(start, e2e.indexOf("await journey('10 ", start));
    expect(body).toMatch(/MSJ-296/);
    expect(body).toContain("'View as a profile'");
    expect(body).not.toMatch(/name: 'View as a profile'[^)]*\)\.click\(/);
  });
});
