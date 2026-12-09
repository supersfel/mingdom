import { PLACES } from './places-data.ts';
import type { PlaceArea } from './places.ts';

/**
 * Daily forecast per trip day (#353), from Open-Meteo: free, no key, CORS open
 * (https://open-meteo.com/). It only looks 16 days ahead; before that the app says so.
 */
export const FORECAST_DAYS = 16;
export const WEATHER_SOURCE = 'https://open-meteo.com/';

export interface DayWeather {
  code: number;
  max: number;
  min: number;
  /** Highest chance of rain or snow that day, %. */
  rain: number | null;
}

/** Where to ask for each area: a sourced coordinate of the area's main place. */
const SPOT_PLACE: Record<PlaceArea, string> = {
  nagoya: 'nagoya-castle',
  shirakawa: 'shirakawago',
  gero: 'gero-onsen',
};

export function weatherSpot(area: PlaceArea): { lat: number; lng: number; source: string } {
  const coord = PLACES.find((p) => p.id === SPOT_PLACE[area])?.coord;
  if (!coord) throw new Error(`no coordinate for ${area}`);
  return coord;
}

export function forecastUrl({ lat, lng }: { lat: number; lng: number }): string {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'Asia/Tokyo',
    forecast_days: String(FORECAST_DAYS),
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parseForecast(json: unknown): Record<string, DayWeather> {
  const d = (json as { daily?: Record<string, unknown[]> } | null)?.daily;
  if (!d || !Array.isArray(d.time)) return {};
  const out: Record<string, DayWeather> = {};
  d.time.forEach((date, i) => {
    const code = num(d.weather_code?.[i]);
    const max = num(d.temperature_2m_max?.[i]);
    const min = num(d.temperature_2m_min?.[i]);
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    if (code === null || max === null || min === null) return;
    const rain = num(d.precipitation_probability_max?.[i]);
    out[date] = { code, max: Math.round(max), min: Math.round(min), rain };
  });
  return out;
}

/** WMO weather codes → icon and a word. */
function looks(code: number): [string, string] | null {
  if (code === 0) return ['☀️', '맑음'];
  if (code <= 2) return ['🌤️', '구름 조금'];
  if (code === 3) return ['☁️', '흐림'];
  if (code === 45 || code === 48) return ['🌫️', '안개'];
  if (code >= 51 && code <= 57) return ['🌦️', '이슬비'];
  if (code >= 61 && code <= 67) return ['🌧️', '비'];
  if (code >= 71 && code <= 77) return ['🌨️', '눈'];
  if (code >= 80 && code <= 82) return ['🌦️', '소나기'];
  if (code === 85 || code === 86) return ['🌨️', '눈 소나기'];
  if (code >= 95 && code <= 99) return ['⛈️', '뇌우'];
  return null;
}

/** "🌨️ 눈 2° / -4° · 비·눈 80%" */
export function weatherLine(w: DayWeather): string {
  const l = looks(w.code);
  const temps = `${w.max}° / ${w.min}°`;
  const rain = w.rain && w.rain > 0 ? ` · 비·눈 ${w.rain}%` : '';
  return `${l ? `${l[0]} ${l[1]}` : '🌡️'} ${temps}${rain}`;
}
