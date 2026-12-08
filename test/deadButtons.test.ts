import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findDeadButtons, findDeadCards } from '../scripts/dead-buttons.mjs';

// MSJ-386 (epic MSJ-376, zero dead-ends): no button in the app may do nothing.
describe('zero dead buttons (MSJ-386)', () => {
  it('every <button> in components/ and App.tsx has an action', () => {
    expect(findDeadButtons()).toEqual([]);
  });

  it('flags a button without an action and accepts the allowed forms', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dead-buttons-'));
    const file = join(dir, 'Sample.tsx');
    writeFileSync(file, [
      '<button className="x">Dead</button>',
      '<button onClick={() => go({ a: 1 })}>Ok</button>',
      '<button type="submit">Send</button>',
      '<button {...props} />',
      '<button disabled>Soon</button>',
    ].join('\n'));
    const dead = findDeadButtons([file]);
    expect(dead).toHaveLength(1);
    expect(dead[0]).toContain(':1:');
  });

  it('no element looks clickable (cursor-pointer) without an action (MSJ-386)', () => {
    expect(findDeadCards()).toEqual([]);
  });

  it('flags a cursor-pointer card without onClick, accepts links and cards with an action', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dead-cards-'));
    const file = join(dir, 'Cards.tsx');
    writeFileSync(file, [
      '<div className="card cursor-pointer">Dead</div>',
      '<div className="card cursor-pointer" onClick={() => open(1)}>Ok</div>',
      '<a href="/x" className="cursor-pointer">Link</a>',
      '<label className="cursor-pointer">Toggle</label>',
      '<button className="disabled:cursor-pointer" onClick={go}>B</button>',
    ].join('\n'));
    const dead = findDeadCards([file]);
    expect(dead).toHaveLength(1);
    expect(dead[0]).toContain(':1:');
  });
});
