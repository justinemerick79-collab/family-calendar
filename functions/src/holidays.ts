import type { Holiday } from './types.js';

/** Google's own US holiday calendar, as the public file that it offers for other calendar apps. It needs no key and no account. */
export const HOLIDAYS_URL = 'https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics';

/** The holidays in that file, by day. Throws if there are none, so that a changed page never replaces a good copy. */
export function readHolidays(file: string): Holiday[] {
  // A line that starts with a space continues the line before it.
  const parts = file.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1);
  const holidays = parts.flatMap((part): Holiday[] => {
    const field = (name: string) => new RegExp(`^${name}(?:;[^:\\r\\n]*)?:(.*)$`, 'm').exec(part)?.[1]?.replace(/\\([,;\\])/g, '$1').trim();
    const date = /^(\d{4})(\d\d)(\d\d)$/.exec(field('DTSTART') ?? '');
    const name = field('SUMMARY');
    if (!date || !name) return [];
    // "Public holiday in District of Columbia" is not a day off for this family.
    return [{ day: `${date[1]}-${date[2]}-${date[3]}`, name: name.replace('(substitute)', '(observed)'), isPublic: field('DESCRIPTION') === 'Public holiday' }];
  });
  if (!holidays.length) throw new Error('No holidays in the file.');
  // December 24 is Christmas Eve first, and only then the day off for Christmas. A narrow day shows only the first words.
  const isMoved = (h: Holiday) => Number(h.name.endsWith('(observed)'));
  return holidays.sort((a, b) => a.day.localeCompare(b.day) || isMoved(a) - isMoved(b) || a.name.localeCompare(b.name));
}
