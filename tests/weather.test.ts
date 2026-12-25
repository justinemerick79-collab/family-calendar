import { expect, test } from 'vitest';
import { chanceText, degrees, readTown, readTowns, readWeather, skyIcon, weatherAt } from '../src/forecast';

const at = (iso: string) => Date.parse(iso);
/** Three days of Open-Meteo's format from midnight in Springfield. Temperatures count up, so that each hour is known by its number. */
function answer(first = '2027-01-13T00:00:00-06:00', count = 72) {
  const start = at(first) / 1000;
  const hours = Array.from({ length: count }, (_, i) => i);
  return {
    timezone: 'America/Chicago',
    current: { temperature_2m: 200.4, weather_code: 0, is_day: 1 },
    hourly: {
      time: hours.map((i) => start + i * 3600), temperature_2m: hours.map((i) => 40 + i), weather_code: hours.map(() => 3),
      is_day: hours.map(() => 1), precipitation_probability: hours.map((i) => (i === 16 ? 60 : 10)),
    },
    daily: {
      time: [0, 1, 2].map((i) => start + i * 86_400), weather_code: [61, 3, 73], temperature_2m_max: [55, 48, 31],
      temperature_2m_min: [32, 30, 19], precipitation_probability_max: [60, 10, null],
    },
  };
}
const nine = at('2027-01-13T09:15:00-06:00');

test('fresh weather is shown as it is, and the lists start with what comes next', () => {
  const shown = weatherAt(readWeather(answer(), nine), nine + 10 * 60_000)!;
  expect(shown.from).toBeUndefined();
  expect(degrees(shown.now.temp)).toBe('200°');
  expect([shown.today!.high, shown.today!.low, shown.chance]).toEqual([55, 32, 'Rain 60%']);
  expect(shown.hours).toHaveLength(12);
  expect(shown.hours[0]!.name).toBe('10 AM');
  expect(shown.days.map((d) => d.day)).toEqual(['2027-01-14', '2027-01-15']);
});

test('old weather never looks new', () => {
  const weather = readWeather(answer(), nine);
  const later = weatherAt(weather, at('2027-01-13T12:20:00-06:00'))!;
  expect(later.from).toBe('From 9:15 AM');
  expect(later.now.temp).toBe(52);
  expect(weatherAt(weather, nine + 24 * 3_600_000)).not.toBeNull();
  expect(weatherAt(weather, nine + 25 * 3_600_000)).toBeNull();
});

test('high, low and chance are for the new day after midnight, in the time of the town', () => {
  const late = at('2027-01-13T23:59:00-06:00');
  const weather = readWeather(answer(), late);
  expect(weatherAt(weather, late)!.today!.high).toBe(55);
  // Still the 13th on this device, which is two hours behind.
  const next = weatherAt(weather, late + 60_000)!;
  expect([next.today!.high, next.chance, next.days[0]!.day]).toEqual([48, '', '2027-01-15']);
});

test('rain that is over does not count, and cold rain is snow', () => {
  const weather = readWeather(answer(), nine);
  expect(weatherAt(weather, at('2027-01-13T16:50:00-06:00'))!.chance).toBe('Rain 60%');
  expect(weatherAt(weather, at('2027-01-13T17:10:00-06:00'))!.chance).toBe('');
  const cold = answer();
  cold.hourly.temperature_2m = cold.hourly.temperature_2m.map(() => 20);
  expect(weatherAt(readWeather(cold, nine), nine)!.chance).toBe('Snow 60%');
});

test('no hour is lost when the clocks change', () => {
  const names = (first: string, now: string) => weatherAt(readWeather(answer(first), at(now)), at(now))!.hours.slice(0, 4).map((h) => h.name);
  expect(names('2027-03-14T00:00:00-06:00', '2027-03-14T00:30:00-06:00')).toEqual(['1 AM', '3 AM', '4 AM', '5 AM']);
  expect(names('2027-11-07T00:00:00-05:00', '2027-11-07T00:30:00-05:00')).toEqual(['1 AM', '1 AM', '2 AM', '3 AM']);
  // The service starts these days at 11 PM or 1 AM. They must keep their dates.
  for (const first of ['2027-11-06T23:00:00-05:00', '2027-11-07T01:00:00-05:00']) expect(readWeather(answer(first), nine).days[0]!.day).toBe('2027-11-07');
});

test('an answer with parts missing is refused, or loses only those parts', () => {
  for (const bad of [null, {}, 'text', { ...answer(), current: undefined }, { ...answer(), hourly: {} }, { ...answer(), daily: null }, { ...answer(), timezone: 'Nowhere/None' }]) expect(() => readWeather(bad, nine)).toThrow();
  const holes = answer() as { hourly: Record<string, unknown[]> };
  holes.hourly.temperature_2m![3] = null;
  holes.hourly.weather_code![4] = 1234;
  delete holes.hourly.precipitation_probability;
  const weather = readWeather(holes, nine);
  expect(weather.hours).toHaveLength(70);
  expect(weatherAt(weather, nine)!.chance).toBe('');
});

test('places have a state, a rounded position, and a country outside the US', () => {
  const place = { name: 'Springfield', admin1: 'Illinois', country: 'United States', country_code: 'US', latitude: 39.80172, longitude: -89.64371 };
  expect(readTowns({ results: [place, { ...place, admin1: undefined, country: 'Canada', country_code: 'CA' }, { name: 'No position' }] })).toEqual([
    { name: 'Springfield, Illinois', latitude: 39.8, longitude: -89.64 },
    { name: 'Springfield, Canada', latitude: 39.8, longitude: -89.64 },
  ]);
  expect(readTowns({ results: Array(9).fill(place) })).toHaveLength(5);
  expect(readTowns({})).toEqual([]);
  expect([readTown(undefined), readTown({}), readTown({ name: 'x', latitude: '1', longitude: 2 })]).toEqual([null, null, null]);
});

test('small numbers and icons', () => {
  expect([degrees(-0.4), degrees(-4.6), chanceText(19), chanceText(20)]).toEqual(['0°', '-5°', '', '20%']);
  expect([skyIcon(0, false), skyIcon(2), skyIcon(81), skyIcon(86), skyIcon(95)]).toEqual(['moon', 'sun-cloud', 'rain', 'snow', 'storm']);
});
