import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { addDays, daysFrom, toDate } from '../src/dates';
import { seasonOf } from '../src/seasons';

test('each month has its look, and special days take over for a time', () => {
  const looks = daysFrom('2027-01-01', 365).reduce<string[]>((all, day) => {
    const season = seasonOf(day);
    if (!all.at(-1)?.startsWith(`${season} `)) all.push(`${season} ${day.slice(5)}`);
    return all;
  }, []);
  expect(looks).toEqual([
    'newyear 01-01', 'january 01-02', 'february 02-01', 'valentine 02-08', 'february 02-15', 'march 03-01', 'patrick 03-11', 'march 03-18',
    'easter 03-22', 'march 03-29', 'april 04-01', 'may 05-01', 'june 06-01', 'independence 06-28', 'july 07-05', 'august 08-01', 'september 09-01',
    'october 10-01', 'halloween 10-18', 'november 11-01', 'thanksgiving 11-22', 'november 11-29', 'christmas 12-01', 'december 12-27', 'newyear 12-31',
  ]);
});

test('Easter and Thanksgiving are on the correct days', () => {
  // The published dates of Easter Sunday and Thanksgiving Day. 2038 has the latest Easter possible.
  const days = { 2024: ['03-31', '11-28'], 2026: ['04-05', '11-26'], 2027: ['03-28', '11-25'], 2028: ['04-16', '11-23'], 2029: ['04-01', '11-22'], 2030: ['04-21', '11-28'], 2038: ['04-25', '11-25'] };
  for (const [year, [easter, thursday]] of Object.entries(days)) {
    const [sunday, day] = [`${year}-${easter}`, `${year}-${thursday}`];
    expect(toDate(sunday).getDay()).toBe(0);
    expect([-7, -6, 0, 1].map((n) => seasonOf(addDays(sunday, n)) === 'easter'), sunday).toEqual([false, true, true, false]);
    expect(toDate(day).getDay()).toBe(4);
    expect([-4, -3, 0, 3, 4].map((n) => seasonOf(addDays(day, n)) === 'thanksgiving'), day).toEqual([false, true, true, true, false]);
  }
});

const css = readFileSync('src/styles.css', 'utf8');
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const light = (color: number[]) => color.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
function contrast(a: number[], b: number[]) {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

test('words have a contrast of 4.5:1 or more in each look, light and dark', () => {
  const seasons = new Set(daysFrom('2027-01-01', 365).map(seasonOf));
  expect(seasons.size).toBe(20);
  const weak: string[] = [];
  const shares = [...css.matchAll(/--band: color-mix\(in srgb, var\(--rail\) (\d+)%, #ffffff\)/g)].map((found) => Number(found[1]) / 100);
  expect(shares).toHaveLength(2);
  for (const [theme, block] of [['light', css.slice(css.indexOf(':root {'))], ['dark', css.slice(css.indexOf(":root[data-theme='dark'] {"))]] as const) {
    const token = (name: string) => rgb(new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(block)![1]!);
    const share = shares[theme === 'light' ? 0 : 1]!;
    for (const season of seasons) {
      const colors = new RegExp(`data-season='${season}'\\] { --day: (#[0-9a-f]{6}); --night: (#[0-9a-f]{6});`).exec(css);
      expect(colors, `${season} has colors`).not.toBeNull();
      const rail = rgb(colors![theme === 'light' ? 1 : 2]!);
      const band = rail.map((v) => v * share + 1 - share);
      for (const words of ['text', 'quiet']) for (const [place, back] of [['rail', rail], ['band', band]] as const) {
        const ratio = contrast(token(words), back);
        if (ratio < 4.5) weak.push(`${season} ${theme}: ${words} on ${place} ${ratio.toFixed(2)}`);
      }
    }
  }
  expect(weak).toEqual([]);
});
