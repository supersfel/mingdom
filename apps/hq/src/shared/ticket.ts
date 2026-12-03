/** How a ticket (issue) is shown in the task list: a short title, an icon and a soft tint. */

const PREFIX = /^([^:：]{1,10})[:：]\s*(.+)$/;

/** "붕어빵: 게임 시작 광고" → "게임 시작 광고": the icon already says which app it belongs to. */
export function ticketTitle(title: string): string {
  const match = PREFIX.exec(title.trim());
  return match?.[2]?.trim() || title;
}

export function ticketIcon(
  category: string,
  projects: readonly { slug: string; icon: string }[],
): string {
  if (category.startsWith('app:')) {
    const slug = category.slice('app:'.length);
    const icon = projects.find((p) => p.slug === slug)?.icon;
    if (icon) return icon;
  }
  if (category === 'area:repo') return '🛠️';
  return '📌';
}

export type TicketTone = 'blue' | 'purple' | 'green';
const TONES: readonly TicketTone[] = ['blue', 'purple', 'green'];

/** A stable soft background per category, so the same app always looks the same. */
export function ticketTone(category: string): TicketTone {
  let hash = 0;
  for (const ch of category) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length] ?? 'blue';
}
