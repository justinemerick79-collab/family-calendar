import { createContext, useCallback, useMemo } from 'react';
import type { SchoolDate } from '../functions/src/types';
import type { Backend } from './backend';
import type { HasSchool } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';
import { hasSchool, labelOn, type School, type SchoolLabel } from './schools';
import { useCopies } from './useCopies';
import { useList } from './useList';

const KEY = 'family-calendar-schools';
const FRESH_MS = 24 * 3_600_000;
/** Also the wait before a new try after a failure. */
const CHECK_MS = 3_600_000;
const OLD_MS = 14 * FRESH_MS;
const NO_DATES: SchoolDate[] = [];

interface SchoolDays {
  label: (day: Day) => SchoolLabel | null;
  hasSchool: HasSchool;
  /** True if this person has a school in Settings. */
  goes: (person: string) => boolean;
}
export const SchoolContext = createContext<SchoolDays>({ label: () => null, hasSchool: () => true, goes: () => false });

export const clearSavedSchools = () => localStorage.removeItem(KEY);

/** The schools, and the dates from their links: a copy on this device that is replaced once a day. */
export function useSchools(backend: Backend, people: Person[], only: Person | null) {
  const list = useList(backend, 'schools');
  // One with no name is only a link that a parent is trying right now.
  const items = useMemo(() => list.items?.filter((s) => s.name), [list.items]);

  // An empty calendar does not replace a copy.
  const load = useCallback((id: string) => backend.listSchoolDays(id).then((dates) => (dates.length ? dates : null)), [backend]);
  const { copyOf, remember } = useCopies(KEY, items, load, FRESH_MS, CHECK_MS);

  const schools = useMemo(() => [...(items ?? [])].sort((a, b) => a.createdAt - b.createdAt), [items]);
  const datesOf = useCallback((school: Pick<School, 'id' | 'link'>) => copyOf(school)?.data ?? NO_DATES, [copyOf]);
  const isOld = (school: School) => Date.now() - (copyOf(school)?.at ?? Infinity) > OLD_MS;
  const days = useMemo((): SchoolDays => {
    const labels = new Map<Day, SchoolLabel | null>();
    return {
      label(day) {
        if (!labels.has(day)) labels.set(day, labelOn(schools, datesOf, only ? [only] : people, day));
        return labels.get(day)!;
      },
      hasSchool: (person, day) => hasSchool(schools, datesOf, person, day),
      goes: (person) => schools.some((s) => s.people.includes(person)),
    };
  }, [schools, datesOf, people, only]);
  return { schools, error: list.error, run: list.run, days, datesOf, isOld, remember };
}
export type FamilySchools = ReturnType<typeof useSchools>;
