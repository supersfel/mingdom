// Prints (as JSON) the apps to deploy for the changes between two commits.
// Usage: node scripts/deploy-targets.mjs <base-sha> <head-sha>   (or "all" to deploy everything)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { deployTargets } from '../packages/utils/src/deploy-targets.ts';

const deployable = readdirSync('apps').filter((name) => {
  const pkg = `apps/${name}/package.json`;
  if (!existsSync(pkg) || !existsSync(`apps/${name}/wrangler.jsonc`)) return false;
  return Boolean(JSON.parse(readFileSync(pkg, 'utf8')).scripts?.deploy);
});

const [base, head] = process.argv.slice(2);
let targets;
if (base === 'all' || !base || /^0+$/.test(base)) {
  targets = deployable; // manual run, or the first push of a branch: deploy everything
} else {
  try {
    const files = execFileSync('git', ['diff', '--name-only', base, head ?? 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\n')
      .filter(Boolean);
    targets = deployTargets(files, deployable);
  } catch {
    targets = deployable; // base commit unknown (e.g. history rewritten): deploy everything
  }
}
process.stdout.write(JSON.stringify(targets));
