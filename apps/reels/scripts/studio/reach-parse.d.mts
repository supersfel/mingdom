export interface Reach {
  impressions: number;
  views: number | null;
  ctr: number | null;
  clicked: number | null;
  watched: string | null;
  sources: [string, number][];
}
export function parseReach(text: string): Reach | null;
export function reachLine(name: string, r: Reach): string;
