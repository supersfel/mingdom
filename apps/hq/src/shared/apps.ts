import type { ProjectCard } from './types.ts';

/** The dashboard's own card: no need for a shortcut to the app you are already in. */
const SELF = 'hq';
const STOPPED = '중단';

/** Apps shown as "내 앱" shortcuts: ones with an address that are not stopped. */
export function launcherApps(projects: readonly ProjectCard[]): ProjectCard[] {
  return projects.filter((p) => p.url !== null && p.slug !== SELF && p.status !== STOPPED);
}
