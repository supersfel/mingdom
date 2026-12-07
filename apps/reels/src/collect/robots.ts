/**
 * robots.txt check. A path may be read when the rules for everyone (`*`) allow it, and also the
 * rules for `Claude-User` when the site writes any (a fetch made for one person, which is what the
 * collector is). Training-crawler blocks such as ClaudeBot are about bulk collection for training,
 * not about reading a list page's titles, so they are not applied here.
 */
interface Group {
  agents: string[];
  rules: { allow: boolean; pattern: string }[];
}

function groups(txt: string): Group[] {
  const out: Group[] = [];
  let cur: Group | undefined;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!.trim();
    if (key === 'user-agent') {
      if (!cur || !lastWasAgent) out.push((cur = { agents: [], rules: [] }));
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if (cur && (key === 'allow' || key === 'disallow')) {
      lastWasAgent = false;
      if (value !== '') cur.rules.push({ allow: key === 'allow', pattern: value });
    } else lastWasAgent = false;
  }
  return out;
}

function matches(pattern: string, path: string): boolean {
  const end = pattern.endsWith('$');
  const body = (end ? pattern.slice(0, -1) : pattern)
    .split('*')
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${end ? '$' : ''}`).test(path);
}

function allowedFor(all: Group[], agent: string, path: string): boolean {
  const mine = all.filter((g) => g.agents.includes(agent));
  const rules = mine.flatMap((g) => g.rules);
  let best: { allow: boolean; len: number } | undefined;
  for (const r of rules) {
    if (!matches(r.pattern, path)) continue;
    const len = r.pattern.length;
    if (!best || len > best.len || (len === best.len && r.allow)) best = { allow: r.allow, len };
  }
  return best?.allow ?? true;
}

/** `path` includes the query string, e.g. `/list?code=best`. */
export function allowed(robotsTxt: string, path: string): boolean {
  const all = groups(robotsTxt);
  if (!allowedFor(all, '*', path)) return false;
  return allowedFor(all, 'claude-user', path);
}
