import { useContext } from 'react';
import type { Day } from './dates';
import { HolidayContext } from './useHolidays';
import { SchoolContext } from './useSchools';

/** `month` = without the early school day of each week. `full` = with the reasons. */
type Where = 'text' | 'month' | 'full';

/** What a day is, for a screen reader: the holiday, and the children with no school. */
export function useDayName() {
  const holidays = useContext(HolidayContext);
  const { label } = useContext(SchoolContext);
  return (day: Day, where: Where = 'text') => [holidays.get(day), label(day)?.[where]].filter(Boolean).join(' · ');
}

/** The holiday and the school day. Neither is an event: no color, not counted, and nothing to open. */
export function Holiday({ day, where = 'text' }: { day: Day; where?: Where }) {
  const holiday = useContext(HolidayContext).get(day);
  const school = useContext(SchoolContext).label(day)?.[where];
  if (!holiday && !school) return null;
  return <span className="holiday">{holiday && <span>{holiday}{school && ' · '}</span>}{school && <span className="school">{school}</span>}</span>;
}
