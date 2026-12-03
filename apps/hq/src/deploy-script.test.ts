import { describe, expect, it } from 'vitest';
import { withoutD1 } from '../scripts/deploy.ts';

describe('withoutD1', () => {
  it('drops the d1_databases binding and its comments, keeps the rest', () => {
    const config = `{
  "name": "x",
  // Free D1 database
  // creates it on first deploy
  "d1_databases": [{ "binding": "DB", "database_name": "mingdom-hq" }],
  // Secrets
  "observability": { "enabled": true },
}`;
    const out = withoutD1(config);
    expect(out).not.toContain('d1_databases');
    expect(out).not.toContain('Free D1 database');
    expect(out).toContain('"name": "x"');
    expect(out).toContain('// Secrets');
    expect(out).toContain('"observability"');
  });
});
