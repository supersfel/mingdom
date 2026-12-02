import type { ProjectCard } from './types.ts';

const DEFAULT_STATUS = '기획';

function parseFrontmatter(lines: string[]): { fields: Map<string, string>; bodyStart: number } {
  const fields = new Map<string, string>();
  if (lines[0]?.trim() !== '---') return { fields, bodyStart: 0 };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.trim() === '---') return { fields, bodyStart: i + 1 };
    const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (!match) continue;
    const value = (match[2] ?? '').replace(/(^|\s+)#.*$/, '').trim();
    fields.set(match[1] ?? '', value);
  }
  // Unterminated frontmatter: treat the whole file as body.
  return { fields: new Map(), bodyStart: 0 };
}

function firstParagraph(lines: string[]): string {
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('<!--')) continue;
    return line;
  }
  return '';
}

function safeUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.toString().replace(/\/$/, '')
      : null;
  } catch {
    return null;
  }
}

const graphemes = new Intl.Segmenter('ko', { granularity: 'grapheme' });

/** The first user-perceived character (keeps emoji like 👩‍💻 whole). */
function firstSymbol(value: string): string {
  const segments = graphemes.segment(value.trim());
  return segments[Symbol.iterator]().next().value?.segment ?? '';
}

/** Parses an `apps/<slug>/PROJECT.md` file into a dashboard card. */
export function parseProjectCard(slug: string, text: string): ProjectCard {
  const lines = text.split(/\r?\n/);
  const { fields, bodyStart } = parseFrontmatter(lines);

  const name = fields.get('name') || slug;
  return {
    slug,
    name,
    status: fields.get('status') || DEFAULT_STATUS,
    url: safeUrl(fields.get('url')),
    icon: firstSymbol(fields.get('icon') ?? '') || firstSymbol(name),
    summary: firstParagraph(lines.slice(bodyStart)),
  };
}
