import { describe, expect, it } from 'vitest';
import { FORECAST_DAYS, forecastUrl, parseForecast, weatherLine, weatherSpot } from './weather.ts';

const sample = {
  daily: {
    time: ['2027-01-12', '2027-01-13'],
    weather_code: [3, 73],
    temperature_2m_max: [8.4, 1.6],
    temperature_2m_min: [-0.6, -4.2],
    precipitation_probability_max: [10, 80],
  },
};

describe('weather (#353)', () => {
  it('asks Open-Meteo for the 16-day daily forecast in Japan time', () => {
    const url = new URL(forecastUrl({ lat: 36.25833, lng: 136.90556 }));
    expect(url.origin).toBe('https://api.open-meteo.com');
    expect(url.searchParams.get('latitude')).toBe('36.2583');
    expect(url.searchParams.get('timezone')).toBe('Asia/Tokyo');
    expect(url.searchParams.get('forecast_days')).toBe(String(FORECAST_DAYS));
    expect(url.searchParams.get('daily')).toContain('weather_code');
  });

  it('reads each day, rounding temperatures', () => {
    expect(parseForecast(sample)).toEqual({
      '2027-01-12': { code: 3, max: 8, min: -1, rain: 10 },
      '2027-01-13': { code: 73, max: 2, min: -4, rain: 80 },
    });
  });

  it('ignores junk instead of throwing', () => {
    expect(parseForecast(null)).toEqual({});
    expect(parseForecast({ daily: { time: ['x'], weather_code: ['a'] } })).toEqual({});
  });

  it('says it in a short line with an icon', () => {
    expect(weatherLine({ code: 73, max: 2, min: -4, rain: 80 })).toBe('🌨️ 눈 2° / -4° · 비·눈 80%');
    expect(weatherLine({ code: 0, max: 10, min: 1, rain: 0 })).toBe('☀️ 맑음 10° / 1°');
    expect(weatherLine({ code: 999, max: 5, min: 0, rain: null })).toBe('🌡️ 5° / 0°');
  });

  it('knows each area spot from a sourced place coordinate', () => {
    for (const area of ['nagoya', 'shirakawa', 'gero'] as const) {
      const spot = weatherSpot(area);
      expect(spot.lat).toBeGreaterThan(34);
      expect(spot.source).toMatch(/^https:\/\//);
    }
  });
});
