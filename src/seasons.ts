import { addDays, toDate, type Day } from './dates';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'] as const;
export type Season = (typeof MONTHS)[number]
  | 'newyear' | 'valentine' | 'patrick' | 'easter' | 'independence' | 'halloween' | 'thanksgiving' | 'christmas';

/** Easter Sunday: the first Sunday after the full moon of spring, by the usual church calculation (Meeus). */
function easter(year: number): Day {
  const [a, b, c] = [year % 19, Math.floor(year / 100), year % 100];
  const moon = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const sunday = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - moon - (c % 4)) % 7;
  const late = Math.floor((a + 11 * moon + 22 * sunday) / 451);
  return addDays(`${year}-03-22`, moon + sunday - 7 * late);
}

/** The fourth Thursday of November. */
const thanksgiving = (year: number): Day => addDays(`${year}-11-22`, (11 - toDate(`${year}-11-22`).getDay()) % 7);

/** Which look a day has. It needs only the date, so it works with no connection and with any choice of holidays. */
export function seasonOf(day: Day): Season {
  const year = Number(day.slice(0, 4));
  const [sunday, thursday] = [easter(year), thanksgiving(year)];
  // The first match wins: the Sunday after Thanksgiving can be December 1.
  const special: [Season, Day, Day][] = [
    ['newyear', `${year}-01-01`, `${year}-01-01`],
    ['valentine', `${year}-02-08`, `${year}-02-14`],
    ['patrick', `${year}-03-11`, `${year}-03-17`],
    ['easter', addDays(sunday, -6), sunday],
    ['independence', `${year}-06-28`, `${year}-07-04`],
    ['halloween', `${year}-10-18`, `${year}-10-31`],
    ['thanksgiving', addDays(thursday, -3), addDays(thursday, 3)],
    ['christmas', `${year}-12-01`, `${year}-12-26`],
    ['newyear', `${year}-12-31`, `${year}-12-31`],
  ];
  return special.find(([, first, last]) => first <= day && day <= last)?.[0] ?? MONTHS[Number(day.slice(5, 7)) - 1]!;
}
