/** Researched scripts waiting in stock/ (#749) and sims/ (#1023), so no run rushes the facts. */
export interface StockItem {
  file: string;
  title: string;
  /** Why it must not go out for now. */
  hold?: string;
}

const plain = (t: string) => t.normalize('NFC').replace(/\s+/g, ' ').trim();

/** The oldest script whose title never went out, and how many are left (it included). */
export function nextStock(
  items: StockItem[],
  published: string[],
): { next: string | null; left: number } {
  const out = new Set(published.map(plain));
  const left = items
    .filter((i) => !i.hold && !out.has(plain(i.title)))
    .sort((a, b) => a.file.localeCompare(b.file));
  return { next: left[0]?.file ?? null, left: left.length };
}
