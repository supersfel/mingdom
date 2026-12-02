const MAX_SLUG_LENGTH = 80;
// Bound the work done on untrusted input: never scan more than this many chars.
const MAX_INPUT_LENGTH = MAX_SLUG_LENGTH * 8;

/**
 * Turns arbitrary text into a URL-safe slug.
 * Keeps letters and digits from any script (Korean included), lowercases,
 * replaces everything else with single hyphens and caps the length.
 */
export function slugify(input: string): string {
  const slug = input
    .slice(0, MAX_INPUT_LENGTH)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  // Cap by code points, not UTF-16 units, so astral characters are never split.
  return Array.from(slug).slice(0, MAX_SLUG_LENGTH).join('').replace(/-+$/, '');
}
