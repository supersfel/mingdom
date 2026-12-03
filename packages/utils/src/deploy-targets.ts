/**
 * Which apps to deploy after a merge to main, from the list of changed files.
 * Used by .github/workflows/deploy.yml (run directly by Node, so: no imports).
 */

/** Changes here can affect every app (shared code, dependencies, compiler settings). */
const SHARED = [
  /^packages\//,
  /^pnpm-lock\.yaml$/,
  /^pnpm-workspace\.yaml$/,
  /^package\.json$/,
  /^tsconfig\.base\.json$/,
];

export function deployTargets(
  changedFiles: readonly string[],
  deployableApps: readonly string[],
): string[] {
  if (changedFiles.some((f) => SHARED.some((re) => re.test(f)))) return [...deployableApps];
  const touched = new Set<string>();
  for (const file of changedFiles) {
    const app = /^apps\/([\w-]+)\//.exec(file)?.[1];
    if (app && deployableApps.includes(app)) touched.add(app);
  }
  return deployableApps.filter((a) => touched.has(a));
}
