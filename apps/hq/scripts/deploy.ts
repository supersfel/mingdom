// Deploys the dashboard. It uses the free D1 database for trip notes when the Cloudflare token may
// use D1; otherwise it deploys without it (notes then say "can't save") instead of failing the deploy.
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The wrangler config minus the D1 binding (and the comment lines that explain it). */
export function withoutD1(config: string): string {
  return config
    .split('\n')
    .filter(
      (line) =>
        !/^\s*\/\/ (Free D1 database|creates it on first deploy)/.test(line) &&
        !line.includes('"d1_databases"'),
    )
    .join('\n');
}

function wrangler(args: string[]) {
  return spawnSync('pnpm', ['exec', 'wrangler', ...args], { stdio: 'inherit' });
}

function main() {
  const probe = spawnSync('pnpm', ['exec', 'wrangler', 'd1', 'list', '--json'], {
    encoding: 'utf8',
  });
  if (probe.status === 0) return process.exit(wrangler(['deploy']).status ?? 1);

  console.warn(
    '::warning::The Cloudflare token cannot use D1, so the dashboard is deployed WITHOUT trip notes storage. ' +
      'Add "D1: Edit" to CLOUDFLARE_API_TOKEN, then re-run Deploy.',
  );
  const tmp = fileURLToPath(new URL('../.wrangler-no-d1.jsonc', import.meta.url));
  writeFileSync(
    tmp,
    withoutD1(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')),
  );
  try {
    process.exit(wrangler(['deploy', '--config', tmp]).status ?? 1);
  } finally {
    rmSync(tmp, { force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
