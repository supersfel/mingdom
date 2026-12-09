import {
  FORECAST_DAYS,
  WEATHER_SOURCE,
  forecastUrl,
  formatDay,
  parseForecast,
  weatherLine,
  weatherSpot,
  type DayWeather,
  type PlaceArea,
} from '@mingdom/trips';
import { useEffect, useState } from 'react';

const DAY_MS = 86_400_000;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);
const KEEP_MS = 30 * 60_000;

/** One request per area per half hour, shared by every day that goes there. */
const cache = new Map<PlaceArea, { at: number; data: Promise<Record<string, DayWeather>> }>();

function forecastFor(area: PlaceArea): Promise<Record<string, DayWeather>> {
  const hit = cache.get(area);
  // A clock that moved back (phone time zone or date change) also counts as stale.
  const age = hit ? Date.now() - hit.at : -1;
  if (hit && age >= 0 && age < KEEP_MS) return hit.data;
  const data = fetch(forecastUrl(weatherSpot(area)))
    .then((res) => (res.ok ? res.json() : null))
    .then(parseForecast)
    .catch(() => {
      cache.delete(area); // try again next time
      return {};
    });
  cache.set(area, { at: Date.now(), data });
  return data;
}

/**
 * The day's weather where the day goes (#353): a forecast line once the day is within
 * Open-Meteo's 16 days, before that when it will show; nothing for past days or on failure.
 */
export function DayWeatherLine({
  date,
  area,
  today,
}: {
  date: string;
  area: PlaceArea;
  today: string;
}) {
  const ahead = Math.round((utc(date) - utc(today)) / DAY_MS);
  const inRange = ahead >= 0 && ahead < FORECAST_DAYS;
  const [weather, setWeather] = useState<DayWeather | null>(null);

  useEffect(() => {
    setWeather(null);
    if (!inRange) return;
    let alive = true;
    void forecastFor(area).then((f) => alive && setWeather(f[date] ?? null));
    return () => {
      alive = false;
    };
  }, [area, date, inRange]);

  if (ahead < 0) return null;
  if (!inRange) {
    const from = new Date(utc(date) - (FORECAST_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
    return <p className="day-weather is-later">🌤️ 날씨 예보는 {formatDay(from)}부터 보여요</p>;
  }
  if (!weather) return null;
  return (
    <p className="day-weather">
      {weatherLine(weather)}{' '}
      <a className="place__cite" href={WEATHER_SOURCE} target="_blank" rel="noreferrer">
        Open-Meteo
      </a>
    </p>
  );
}
