import { useContext } from 'react';
import type { Day } from './dates';
import { HolidayContext } from './useHolidays';

/** The name of a holiday. It is not an event: it has no color, is not counted, and cannot be opened. */
export function Holiday({ day }: { day: Day }) {
  const name = useContext(HolidayContext).get(day);
  return name ? <span className="holiday">{name}</span> : null;
}
