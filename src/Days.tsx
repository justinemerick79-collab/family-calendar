import { EVERY_DAY } from './chores';
import { daysFrom, format } from './dates';
import { SCHOOL_DAYS } from './routines';

/** 2026-12-20 is a Sunday. */
const WEEKDAYS = daysFrom('2026-12-20', 7);
export const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));

/** `school` = Monday to Friday has a name of its own. */
export const daysText = (days: number[], school = false) =>
  sameDays(days, EVERY_DAY) ? 'Every day'
    : school && sameDays(days, SCHOOL_DAYS) ? 'School days'
    : WEEKDAYS.filter((_, i) => days.includes(i)).map((d) => format(d, { weekday: 'short' })).join(', ');

export function DayButtons({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return WEEKDAYS.map((d, i) => (
    <button key={d} aria-label={format(d, { weekday: 'long' })} aria-pressed={value.includes(i)} onClick={() => onChange(value.includes(i) ? value.filter((n) => n !== i) : [...value, i])}>{format(d, { weekday: 'short' })}</button>
  ));
}
