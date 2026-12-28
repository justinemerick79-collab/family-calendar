import { readCalendarFile } from './calendarFile.js';
import type { Holiday } from './types.js';

/** Google's own US holiday calendar, as the public file that it offers for other calendar apps. It needs no key and no account. */
export const HOLIDAYS_URL = 'https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics';

/** The holidays in that file, by day. Throws if there are none, so that a changed page never replaces a good copy. */
export function readHolidays(file: string): Holiday[] {
  const holidays = readCalendarFile(file).map(({ title, about, from }): Holiday =>
    // "Public holiday in District of Columbia" is not a day off for this family.
    ({ day: from, name: title.replace('(substitute)', '(observed)'), isPublic: about === 'Public holiday' }));
  if (!holidays.length) throw new Error('No holidays in the file.');
  // December 24 is Christmas Eve first, and only then the day off for Christmas. A narrow day shows only the first words.
  const isMoved = (h: Holiday) => Number(h.name.endsWith('(observed)'));
  return holidays.sort((a, b) => a.day.localeCompare(b.day) || isMoved(a) - isMoved(b) || a.name.localeCompare(b.name));
}
