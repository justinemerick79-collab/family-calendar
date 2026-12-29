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
