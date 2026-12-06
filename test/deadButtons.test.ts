import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findDeadButtons } from '../scripts/dead-buttons.mjs';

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
});
