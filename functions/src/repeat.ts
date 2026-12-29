import type { Repeat, RepeatRule, SimpleRepeat } from './types.js';

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const UNITS: SimpleRepeat[] = ['daily', 'weekly', 'monthly', 'yearly'];
const PLACES: RepeatRule['on'][] = ['weekday', 'last-weekday', 'last-day'];
const DAY = /^\d{4}-\d\d-\d\d$/;

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const weekday = (day: string) => utc(day).getUTCDay();
const nth = (day: string) => Math.ceil(utc(day).getUTCDate() / 7);
/** The date some days later is in the next month. */
const isLast = (day: string, days: number) => utc(day).getUTCDate() + days > new Date(Date.UTC(utc(day).getUTCFullYear(), utc(day).getUTCMonth() + 1, 0)).getUTCDate();

const isEndOfFebruary = (day: string) => day.slice(5, 7) === '02' && isLast(day, 1);

/** "2027-06-10 17:00:00" on the clock of a time zone. */
const clock = (time: number, timeZone: string) => new Date(time).toLocaleString('sv-SE', { timeZone });

export function isTimeZone(timeZone: string): boolean {
  try {
    clock(0, timeZone);
    return true;
  } catch {
    return false;
  }
}

/** Google wants the end of a timed series as a moment in UTC: here, the last second of that day for the family. */
function endOf(day: string, timeZone: string): string {
  const wanted = Date.parse(`${day}T23:59:59Z`);
  const ahead = (time: number) => Date.parse(`${clock(time, timeZone).replace(' ', 'T')}Z`) - time;
  // The second step is for a clock change between the two.
  const time = wanted - ahead(wanted - ahead(wanted));
  return new Date(time).toISOString().replace(/[-:]|\.\d+/g, '');
}

/** What a series is: its first date as Google gives it, or as the app sends it. */
interface Start { allDay: boolean; start: string; timeZone: string }

const localStart = ({ allDay, start, timeZone }: Start) => (allDay ? `${start} 00:00:00` : clock(Date.parse(start), timeZone));

/** The last day of the family on which the series can still start, or null for an end that is not clear. */
function lastDay(until: string, first: Start): string | null {
  const parts = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)Z)?$/.exec(until);
  if (!parts) return null;
  const [, y, m, d, h, min, s] = parts;
  if (h === undefined || first.allDay) return `${y}-${m}-${d}`;
  const [day, time] = clock(Date.parse(`${y}-${m}-${d}T${h}:${min}:${s}Z`), first.timeZone).split(' ') as [string, string];
  // The series ends before the event of that day.
  return time < localStart(first).slice(11) ? new Date(utc(day).getTime() - 86_400_000).toISOString().slice(0, 10) : day;
}

/** Reads only the patterns that the form can show and `writeRepeat` can build again. All others are 'custom', and stay as they are. */
export function readRepeat(recurrence: string[] | undefined, first: Start): Repeat {
  if (!recurrence?.length) return 'none';
  if (recurrence.length > 1 || !recurrence[0]!.startsWith('RRULE:')) return 'custom';
  const parts = new Map(recurrence[0]!.slice(6).split(';').map((part) => part.split('=') as [string, string]));
  const take = (name: string) => {
    const value = parts.get(name);
    parts.delete(name);
    return value;
  };
  const day = localStart(first).slice(0, 10);
  const rule: RepeatRule = { unit: take('FREQ')?.toLowerCase() as SimpleRepeat, every: Number(take('INTERVAL') ?? 1) };
  const weekStart = take('WKST') ?? 'MO';
  if (rule.unit === 'weekly') {
    rule.days = (take('BYDAY')?.split(',').map((code) => CODES.indexOf(code)) ?? [weekday(day)]).sort((a, b) => a - b);
    // With more than one week between, the first day of the week decides which Sunday is meant.
    if (rule.every > 1 && rule.days.length > 1 && rule.days.includes(0) && weekStart !== 'SU') return 'custom';
  }
  if (rule.unit === 'monthly') {
    const place = take('BYDAY');
    const date = take('BYMONTHDAY');
    if (place && date) return 'custom';
    if (place === `${nth(day)}${CODES[weekday(day)]}` && nth(day) < 5) rule.on = 'weekday';
    else if (place === `-1${CODES[weekday(day)]}`) rule.on = 'last-weekday';
    else if (date === '-1') rule.on = 'last-day';
    else if (place || (date && Number(date) !== Number(day.slice(8)))) return 'custom';
  }
  if (rule.unit === 'yearly' && isEndOfFebruary(day) && parts.get('BYMONTH') === '2' && parts.get('BYMONTHDAY') === '-1') {
    take('BYMONTH');
    take('BYMONTHDAY');
    rule.on = 'last-day';
  }
  const until = take('UNTIL');
  const count = take('COUNT');
  if (until) {
    const last = lastDay(until, first);
    if (!last) return 'custom';
    rule.until = last;
  }
  if (count) rule.count = Number(count);
  return parts.size > 0 || repeatProblem(rule, first) ? 'custom' : rule;
}

/** The words of a page that is older than 2026-12-28. */
const asRule = (repeat: RepeatRule | SimpleRepeat, day: string): RepeatRule =>
  typeof repeat === 'string' ? { unit: repeat, every: 1, ...(repeat === 'weekly' && { days: [weekday(day)] }) } : repeat;

export function writeRepeat(repeat: RepeatRule | SimpleRepeat, first: Start): string[] {
  const day = localStart(first).slice(0, 10);
  const { unit, every, days = [], on, until, count } = asRule(repeat, day);
  const code = CODES[weekday(day)];
  const parts = [
    `FREQ=${unit.toUpperCase()}`,
    every > 1 && `INTERVAL=${every}`,
    days.length > 1 && every > 1 && 'WKST=SU',
    days.length > 1 && `BYDAY=${days.map((n) => CODES[n]).join(',')}`,
    on === 'weekday' && `BYDAY=${nth(day)}${code}`,
    on === 'last-weekday' && `BYDAY=-1${code}`,
    on === 'last-day' && unit === 'yearly' && 'BYMONTH=2',
    on === 'last-day' && 'BYMONTHDAY=-1',
    until && `UNTIL=${first.allDay ? until.replaceAll('-', '') : endOf(until, first.timeZone)}`,
    count && `COUNT=${count}`,
  ];
  return [`RRULE:${parts.filter(Boolean).join(';')}`];
}

const isCount = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 99;

/** What is wrong with a rule from the browser, or null. Google counts a first date that is not in the pattern, so that is refused too. */
export function repeatProblem(repeat: unknown, first: Start): string | null {
  const wrong = 'The repeat setting is not valid.';
  if (repeat === 'none' || UNITS.includes(repeat as SimpleRepeat)) return null;
  if (!repeat || typeof repeat !== 'object') return wrong;
  const { unit, every, days, on, until, count } = repeat as RepeatRule;
  const day = localStart(first).slice(0, 10);
  if (!UNITS.includes(unit) || !isCount(every)) return wrong;
  if ((days !== undefined) !== (unit === 'weekly') || (on !== undefined && !(unit === 'monthly' ? PLACES.includes(on) : unit === 'yearly' && on === 'last-day' && isEndOfFebruary(day)))) return wrong;
  if (days && (!Array.isArray(days) || new Set(days).size !== days.length || !days.every((n) => n in CODES) || !days.includes(weekday(day)))) return wrong;
  if ((on === 'weekday' && nth(day) > 4) || (on === 'last-weekday' && !isLast(day, 7)) || (on === 'last-day' && !isLast(day, 1))) return wrong;
  if ((until !== undefined && count !== undefined) || (count !== undefined && !isCount(count))) return wrong;
  if (until !== undefined && (typeof until !== 'string' || !DAY.test(until) || Number.isNaN(utc(until).getTime()))) return wrong;
  return until !== undefined && until < day ? 'The repeats must end after the first date.' : null;
}
