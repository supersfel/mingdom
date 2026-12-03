/**
 * Where "Claude에게 물어보기" goes. Claude Code home opens a new chat; the user can instead save
 * the link of the session running on their PC (Remote Control), so the question lands there.
 */
export const CLAUDE_HOME = 'https://claude.ai/code';
export const SESSION_KEY = 'hq-claude-session';

/** The address if it is an https claude.ai page (claude.ai links open the Claude app), else null. */
export function claudeSessionUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' && url.hostname === 'claude.ai' ? url.href : null;
  } catch {
    return null;
  }
}

export function readClaudeLink(storage: Pick<Storage, 'getItem'>): string {
  try {
    return claudeSessionUrl(storage.getItem(SESSION_KEY) ?? '') ?? CLAUDE_HOME;
  } catch {
    return CLAUDE_HOME; // storage blocked
  }
}

/** Saves a checked address (null forgets it). */
export function saveClaudeLink(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  url: string | null,
): void {
  try {
    if (url === null) storage.removeItem(SESSION_KEY);
    else storage.setItem(SESSION_KEY, url);
  } catch {
    // Not saved; it still works for this visit.
  }
}
