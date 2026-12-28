import { useContext } from 'react';
import { EVERY_DAY, sameDays, SCHOOL_DAYS } from './chores';
import { daysFrom, format } from './dates';
import { PeopleContext } from './People';
import { SchoolContext } from './useSchools';

/** 2026-12-20 is a Sunday. */
const WEEKDAYS = daysFrom('2026-12-20', 7);

export const daysText = (days: number[]) =>
  sameDays(days, EVERY_DAY) ? 'Every day'
    : sameDays(days, SCHOOL_DAYS) ? 'School days'
    : WEEKDAYS.filter((_, i) => days.includes(i)).map((d) => format(d, { weekday: 'short' })).join(', ');

export function DayButtons({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return WEEKDAYS.map((d, i) => (
    <button key={d} aria-label={format(d, { weekday: 'long' })} aria-pressed={value.includes(i)} onClick={() => onChange(value.includes(i) ? value.filter((n) => n !== i) : [...value, i])}>{format(d, { weekday: 'short' })}</button>
  ));
}

/** What "School days" means for each person on a task. */
export function SchoolDaysNote({ people }: { people: string[] }) {
  const { goes } = useContext(SchoolContext);
  const present = useContext(PeopleContext).filter((p) => !p.removed && people.includes(p.id));
  const names = (inSchool: boolean) => present.filter((p) => goes(p.id) === inSchool).map((p) => p.name).join(', ');
  return (
    <>
      {names(true) && <p className="quiet">Follows the school calendar of {names(true)}.</p>}
      {names(false) && <p className="quiet">Monday to Friday for {names(false)}, with no school in Settings.</p>}
      {!present.length && <p className="quiet">Monday to Friday.</p>}
    </>
  );
}
