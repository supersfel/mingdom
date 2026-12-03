import { describe, expect, it } from 'vitest';
import { deployTargets } from './deploy-targets';

const apps = ['bungeoppang', 'hq'];

describe('deployTargets (which apps to deploy after a merge)', () => {
  it('deploys only the apps whose files changed', () => {
    expect(deployTargets(['apps/hq/src/web/App.tsx', 'apps/hq/PROJECT.md'], apps)).toEqual(['hq']);
    expect(
      deployTargets(['apps/bungeoppang/src/styles.css', 'apps/hq/src/server/app.ts'], apps),
    ).toEqual(['bungeoppang', 'hq']);
  });

  it('deploys nothing for docs, rules or CI-only changes', () => {
    expect(
      deployTargets(['docs/decisions/0006.md', 'CLAUDE.md', '.claude/skills/x/SKILL.md'], apps),
    ).toEqual([]);
  });

  it('deploys every app when shared code or dependencies change', () => {
    expect(deployTargets(['packages/utils/src/contrast.ts'], apps)).toEqual(apps);
    expect(deployTargets(['pnpm-lock.yaml'], apps)).toEqual(apps);
    expect(deployTargets(['tsconfig.base.json'], apps)).toEqual(apps);
  });

  it('ignores apps that cannot be deployed and odd paths', () => {
    expect(deployTargets(['apps/notes/README.md', 'apps/../x', ''], apps)).toEqual([]);
  });
});
