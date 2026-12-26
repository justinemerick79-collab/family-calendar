import type { Holiday } from '../functions/src/types';
import type { Day } from './dates';

export type HolidayChoice = 'all' | 'public' | 'none';
export const HOLIDAY_CHOICES: [HolidayChoice, string][] = [['all', 'All'], ['public', 'Public only'], ['none', 'None']];

/** What each day says. Two holidays on one day are in one line. */
export function namesByDay(holidays: Holiday[], choice: HolidayChoice): Map<Day, string> {
  const names = new Map<Day, string>();
  if (choice === 'none') return names;
  for (const { day, name, isPublic } of holidays) {
    if (isPublic || choice === 'all') names.set(day, names.has(day) ? `${names.get(day)}, ${name}` : name);
  }
  return names;
}
