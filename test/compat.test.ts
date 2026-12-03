import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Syntax that older phones cannot parse breaks the whole bundle (not just one feature), because the
// build does not transpile regular-expression features. iOS Safari before 16.4 has no lookbehind.
function files(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(tsx?|jsx?)$/.test(n)) out.push(p);
  }
  return out;
}

describe('browser compatibility of app code', () => {
  const app = [...files('components'), ...files('services'), ...files('hooks'), 'App.tsx', 'index.tsx'];
  it('uses no regex lookbehind (iOS Safari < 16.4 fails to load the bundle)', () => {
    const bad = app.filter((f) => /\(\?<[=!]/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
