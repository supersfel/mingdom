// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  CLAUDE_HOME,
  SESSION_KEY,
  claudeSessionUrl,
  readClaudeLink,
  saveClaudeLink,
} from './claude-link.ts';

afterEach(() => localStorage.clear());

describe('Claude session link', () => {
  it('accepts only https claude.ai addresses', () => {
    expect(claudeSessionUrl(' https://claude.ai/code/session_abc ')).toBe(
      'https://claude.ai/code/session_abc',
    );
    expect(claudeSessionUrl('http://claude.ai/code/x')).toBeNull();
    expect(claudeSessionUrl('https://claude.ai.evil.com/x')).toBeNull();
    expect(claudeSessionUrl('javascript:alert(1)')).toBeNull();
    expect(claudeSessionUrl('아무거나')).toBeNull();
  });

  it('opens the saved session, else Claude Code home; ignores junk in storage', () => {
    expect(readClaudeLink(localStorage)).toBe(CLAUDE_HOME);
    saveClaudeLink(localStorage, 'https://claude.ai/code/session_abc');
    expect(readClaudeLink(localStorage)).toBe('https://claude.ai/code/session_abc');
    localStorage.setItem(SESSION_KEY, 'javascript:alert(1)');
    expect(readClaudeLink(localStorage)).toBe(CLAUDE_HOME);
    saveClaudeLink(localStorage, null);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
