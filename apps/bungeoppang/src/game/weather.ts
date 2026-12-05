export interface Weather {
  id: 'sunny' | 'rain' | 'cold' | 'festival';
  name: string;
  mark: string;
  hint: string;
  /** What it does to the day, in a few words, for the chip next to the money. */
  tag: string;
  /** Chip colors (fixed, so they read the same in light and dark). */
  fill: string;
  ink: string;
  /** Multiplies the time between customers (above 1 is slower). */
  arrival: number;
  /** Multiplies what breads sell for. */
  price: number;
  /** Chance weight when the day's weather is drawn. */
  weight: number;
}

export const WEATHERS: Weather[] = [
  {
    id: 'sunny',
    mark: '☀️',
    name: '맑음',
    hint: '평범한 하루예요',
    tag: '',
    fill: '#f6c453',
    ink: '#2b1d16',
    arrival: 1,
    price: 1,
    weight: 40,
  },
  {
    id: 'rain',
    mark: '☔',
    name: '비 오는 날',
    hint: '손님이 뜸해요',
    tag: '손님 적음',
    fill: '#b9d3ee',
    ink: '#12263f',
    arrival: 1.4,
    price: 1,
    weight: 20,
  },
  {
    id: 'cold',
    mark: '❄️',
    name: '쌀쌀한 날',
    hint: '붕어빵이 잘 팔려서 값이 15% 올라요',
    tag: '값 +15%',
    fill: '#8ec9f0',
    ink: '#0b2a40',
    arrival: 1,
    price: 1.15,
    weight: 20,
  },
  {
    id: 'festival',
    mark: '🎉',
    name: '동네 축제',
    hint: '손님이 몰려와요',
    tag: '손님 폭주',
    fill: '#f7b3c8',
    ink: '#4a1226',
    arrival: 0.7,
    price: 1,
    weight: 20,
  },
];

/** Today's weather, decided by the date (YYYY-MM-DD) so it is the same all day and needs no saving. */
export function weatherOf(day: string): Weather {
  // No real date (a brand-new game before the first day rolls): an ordinary day.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return WEATHERS[0]!;
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  const total = WEATHERS.reduce((s, w) => s + w.weight, 0);
  let roll = (h >>> 0) % total;
  for (const w of WEATHERS) {
    if (roll < w.weight) return w;
    roll -= w.weight;
  }
  return WEATHERS[0]!;
}
