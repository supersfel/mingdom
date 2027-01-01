/** How dark a photo gets under a chart: enough for the text to read, light enough to still see it. */
export const SHADE = [8, 9, 12] as const;
export const CHART_COLORS = { gold: '#ffd46b', dim: '#b9b5a8', white: '#ffffff' } as const;

/** A single big number needs less shade than rows with dim text. */
export function shadeOf(
  kind: 'number' | 'bars' | 'timeline' | 'holes' | 'draft' | 'keypad' | 'table' | 'ridge',
): number {
  return kind === 'number' ? 0.62 : 0.7;
}
