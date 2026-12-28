import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import type { SchoolDate } from '../functions/src/types';
import type { Backend } from './backend';
import type { HasSchool } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';
import { hasSchool, labelOn, type School, type SchoolLabel } from './schools';
import { useList } from './useList';

const KEY = 'family-calendar-schools';
const FRESH_MS = 24 * 3_600_000;
/** Also the wait before a new try after a failure. */
const CHECK_MS = 3_600_000;
const OLD_MS = 14 * FRESH_MS;

type Copies = Record<string, { link: string; at: number; dates: SchoolDate[] } | undefined>;

interface SchoolDays {
  label: (day: Day) => SchoolLabel | null;
  hasSchool: HasSchool;
  /** True if this person has a school in Settings. */
  goes: (person: string) => boolean;
}
export const SchoolContext = createContext<SchoolDays>({ label: () => null, hasSchool: () => true, goes: () => false });

function read(): Copies {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {};
  } catch {
    // Unreadable or blocked storage means that none are known yet.
    return {};
  }
}
export const clearSavedSchools = () => localStorage.removeItem(KEY);

/** The schools, and the dates from their links: a copy on this device that is replaced once a day. */
export function useSchools(backend: Backend, people: Person[], only: Person | null) {
  const list = useList(backend, 'schools');
  const [copies, setCopies] = useState(read);
  // One with no name is only a link that a parent is trying right now.
  const items = useMemo(() => list.items?.filter((s) => s.name), [list.items]);

  const remember = useCallback((id: string, link: string, dates: SchoolDate[]) => {
    setCopies((last) => {
      const next = { ...last, [id]: { link, at: Date.now(), dates } };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // It still works until the app closes.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!items) return;
    const run = () => {
      if (document.visibilityState !== 'visible') return;
      const saved = read();
      for (const { id, link } of items) {
        const copy = saved[id];
        const age = Date.now() - (copy?.at ?? 0);
        if (!link || (copy?.link === link && age >= 0 && age < FRESH_MS)) continue;
        // After a failure, or an empty calendar, the last copy stays, and Settings says so when it is old.
        backend.listSchoolDays(id).then((dates) => { if (dates.length) remember(id, link, dates); }, () => {});
      }
    };
    run();
    const timer = setInterval(run, CHECK_MS);
    document.addEventListener('visibilitychange', run);
    addEventListener('online', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      removeEventListener('online', run);
    };
  }, [backend, items, remember]);

  const schools = useMemo(() => [...(items ?? [])].sort((a, b) => a.createdAt - b.createdAt), [items]);
  const datesOf = useCallback(({ id, link }: Pick<School, 'id' | 'link'>) => (link && copies[id]?.link === link ? copies[id].dates : []), [copies]);
  const isOld = ({ id, link }: School) => link !== '' && copies[id]?.link === link && Date.now() - copies[id].at > OLD_MS;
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
