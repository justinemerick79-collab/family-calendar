import { expect, test } from 'vitest';
import { readHolidays } from '../functions/src/holidays';
import { namesByDay } from '../src/holidays';

/** As Google sends it: a long line goes on after a new line and a space. */
const entry = (day: string, name: string, about: string) => ['BEGIN:VEVENT', `DTSTART;VALUE=DATE:${day}`, `DESCRIPTION:${about}`, `SUMMARY:${name}`, 'END:VEVENT'].join('\r\n');
const OBSERVANCE = 'Observance\\nTo hide observances\\, go to Google Calendar Setting\r\n s > Holidays in United States';
const FILE = ['BEGIN:VCALENDAR', 'X-WR-CALNAME:Holidays in United States',
  entry('20271224', 'Christmas Eve', OBSERVANCE), entry('20271224', 'Christmas Day (substitute)', 'Public holiday'),
  entry('20271031', 'Halloween', OBSERVANCE), entry('20250120', 'Inauguration Day\\, (regional\r\n  holiday)', 'Public holiday in District of Columbia'),
  entry('20271125T100000Z', 'Not a day', 'Public holiday'), 'END:VCALENDAR'].join('\r\n');

test('the file from Google becomes days with names, and the day off for another day comes last', () => {
  expect(readHolidays(FILE)).toEqual([
    { day: '2025-01-20', name: 'Inauguration Day, (regional holiday)', isPublic: false },
    { day: '2027-10-31', name: 'Halloween', isPublic: false },
    { day: '2027-12-24', name: 'Christmas Eve', isPublic: false },
    { day: '2027-12-24', name: 'Christmas Day (observed)', isPublic: true },
  ]);
  expect(() => readHolidays('<html>Sorry</html>')).toThrow();
});

test('the choice decides which names show, and two on one day share a line', () => {
  const holidays = readHolidays(FILE);
  expect(namesByDay(holidays, 'all').get('2027-12-24')).toBe('Christmas Eve, Christmas Day (observed)');
  expect([...namesByDay(holidays, 'public')]).toEqual([['2027-12-24', 'Christmas Day (observed)']]);
  expect(namesByDay(holidays, 'none').size).toBe(0);
});
