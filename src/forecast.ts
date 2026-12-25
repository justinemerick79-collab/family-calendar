import type { Day } from './dates';

/** Everything about the weather that is not on the screen. It comes from Open-Meteo.com, times are in milliseconds, temperatures in °F. */
export interface Town { name: string; latitude: number; longitude: number }
export type Sky = 'sun' | 'moon' | 'sun-cloud' | 'moon-cloud' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
interface Hour { at: number; temp: number; code: number; light: boolean; chance: number }
interface DayWeather { day: Day; code: number; high: number; low: number; chance: number }
export interface Weather {
  /** When this device got it. */
  loadedAt: number;
  zone: string;
  now: Pick<Hour, 'temp' | 'code' | 'light'>;
  hours: Hour[];
  days: DayWeather[];
}

const HOUR = 3_600_000;
/** A smaller chance is noise from across the room. */
const MIN_CHANCE = 20;

/** The numbers that the service sends for the sky, in our words. */
const WORDS: [string, number[]][] = [
  ['Clear', [0, 1]], ['Partly cloudy', [2]], ['Cloudy', [3]], ['Fog', [45, 48]], ['Drizzle', [51, 53, 55]], ['Freezing rain', [56, 57, 66, 67]],
  ['Rain', [61, 63, 65]], ['Snow', [71, 73, 75, 77, 85, 86]], ['Showers', [80, 81, 82]], ['Storm', [95, 96, 99]],
];
export const skyWords = (code: number) => WORDS.find(([, codes]) => codes.includes(code))?.[0];

export function skyIcon(code: number, light = true): Sky {
  switch (skyWords(code)) {
    case 'Clear': return light ? 'sun' : 'moon';
    case 'Partly cloudy': return light ? 'sun-cloud' : 'moon-cloud';
    case 'Fog': return 'fog';
    case 'Snow': return 'snow';
    case 'Storm': return 'storm';
    case 'Cloudy': case undefined: return 'cloud';
    default: return 'rain';
  }
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isSky = (value: unknown): value is number => isNumber(value) && skyWords(value) !== undefined;
const chanceOf = (value: unknown) => (isNumber(value) ? value : 0);

/** The day in the town, which can differ from the day on this device. */
const dayIn = (zone: string, at: number): Day => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);

/** Checks the answer of the service. An hour or day with a part missing is left out; nothing usable at all is an error. */
export function readWeather(answer: unknown, loadedAt: number): Weather {
  const { timezone: zone, current, hourly, daily } = (answer ?? {}) as { timezone: string } & Record<string, Record<string, unknown[]>>;
  const column = (table: Record<string, unknown[]> | undefined, name: string) => (Array.isArray(table?.[name]) ? table[name] : []);
  const [temp, code] = [current?.temperature_2m, current?.weather_code] as unknown[];
  const hours = column(hourly, 'time').flatMap((time, i): Hour[] => {
    const [temp, code] = [column(hourly, 'temperature_2m')[i], column(hourly, 'weather_code')[i]];
    if (!isNumber(time) || !isNumber(temp) || !isSky(code)) return [];
    return [{ at: time * 1000, temp, code, light: column(hourly, 'is_day')[i] !== 0, chance: chanceOf(column(hourly, 'precipitation_probability')[i]) }];
  });
  const days = column(daily, 'time').flatMap((time, i): DayWeather[] => {
    const [high, low, code] = [column(daily, 'temperature_2m_max')[i], column(daily, 'temperature_2m_min')[i], column(daily, 'weather_code')[i]];
    if (!isNumber(time) || !isNumber(high) || !isNumber(low) || !isSky(code)) return [];
    // From noon, because near a clock change the service starts a day one hour early or late.
    return [{ day: dayIn(zone, time * 1000 + 12 * HOUR), code, high, low, chance: chanceOf(column(daily, 'precipitation_probability_max')[i]) }];
  });
  if (!isNumber(temp) || !isSky(code) || !hours.length || !days.length) throw new Error('The weather came with parts missing.');
  return { loadedAt, zone, now: { temp, code, light: (current?.is_day as unknown) !== 0 }, hours, days };
}

/** "60%", or nothing for a small chance. */
export const chanceText = (chance: number) => (chance >= MIN_CHANCE ? `${Math.round(chance)}%` : '');
const isSnow = ({ code, temp }: Hour) => skyWords(code) === 'Snow' || (['Clear', 'Partly cloudy', 'Cloudy', 'Fog'].includes(skyWords(code)!) && temp <= 32);

export const degrees = (temp: number) => `${Math.round(temp) || 0}°`;

export interface ShownWeather {
  now: Weather['now'];
  /** Set when the weather is more than an hour old: the time it is from. */
  from?: string;
  today?: DayWeather | undefined;
  /** "Rain 60%" for the hours of today that are left. */
  chance: string;
  hours: (Hour & { name: string })[];
  days: DayWeather[];
}

/** What to show at this moment. Old weather never looks new: after an hour it is the forecast for the present hour, and after a day it is nothing. */
export function weatherAt(weather: Weather, now: number): ShownWeather | null {
  const { loadedAt, zone, hours, days } = weather;
  const age = now - loadedAt;
  const present = hours.filter((h) => h.at <= now).at(-1);
  if (age > 24 * HOUR || (age > HOUR && !present)) return null;
  const time = (at: number, minute?: '2-digit') => new Date(at).toLocaleTimeString('en-US', { timeZone: zone, hour: 'numeric', minute });
  const today = dayIn(zone, now);
  const wettest = hours.filter((h) => h.at > now - HOUR && dayIn(zone, h.at) === today).reduce<Hour | undefined>((a, b) => (a && a.chance >= b.chance ? a : b), undefined);
  return {
    now: age > HOUR ? present! : weather.now,
    ...(age > HOUR && { from: `From ${time(loadedAt, '2-digit')}` }),
    today: days.find((d) => d.day === today),
    chance: wettest && chanceText(wettest.chance) ? `${isSnow(wettest) ? 'Snow' : 'Rain'} ${chanceText(wettest.chance)}` : '',
    hours: hours.filter((h) => h.at > now).slice(0, 12).map((h) => ({ ...h, name: time(h.at) })),
    days: days.filter((d) => d.day > today).slice(0, 7),
  };
}

/** The saved town, or null if there is none or it is not usable. */
export function readTown(data: unknown): Town | null {
  const { name, latitude, longitude } = (data ?? {}) as Partial<Town>;
  return typeof name === 'string' && isNumber(latitude) && isNumber(longitude) ? { name, latitude, longitude } : null;
}

/** Up to five places from the search. The position is rounded to about 1 km: enough for weather, and less exact than a home. */
export function readTowns(answer: unknown): Town[] {
  const { results } = (answer ?? {}) as { results?: Record<string, unknown>[] };
  const round = (value: unknown) => (isNumber(value) ? Math.round(value * 100) / 100 : value);
  return (Array.isArray(results) ? results : []).flatMap((r) => {
    const name = [r.name, r.admin1, r.country_code !== 'US' && r.country].filter(Boolean).join(', ');
    return readTown({ name, latitude: round(r.latitude), longitude: round(r.longitude) }) ?? [];
  }).slice(0, 5);
}

/** One copy on this device, for when there is no wifi. */
const KEY = 'family-calendar-weather';
const placeOf = (town: Town) => `${town.latitude},${town.longitude}`;

export function savedWeather(town: Town): Weather | null {
  try {
    const { place, weather } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return place === placeOf(town) ? weather : null;
  } catch {
    return null;
  }
}
export function saveWeather(town: Town, weather: Weather) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ place: placeOf(town), weather }));
  } catch {
    // Storage is full or blocked: the app only loses its offline copy.
  }
}
export const clearSavedWeather = () => localStorage.removeItem(KEY);
