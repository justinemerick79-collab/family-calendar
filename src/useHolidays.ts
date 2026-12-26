import { createContext, useEffect, useMemo, useState } from 'react';
import type { Holiday } from '../functions/src/types';
import type { Backend } from './backend';
import type { Day } from './dates';
import { HOLIDAY_CHOICES, namesByDay, type HolidayChoice } from './holidays';

const KEY = 'family-calendar-holidays';
const CHOICE_KEY = 'family-calendar-holidays-shown';
const FRESH_MS = 24 * 3_600_000;
/** Also the wait before a new try after a failure. */
const CHECK_MS = 3_600_000;

export const HolidayContext = createContext<Map<Day, string>>(new Map());

function read(): { holidays: Holiday[]; at: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(saved?.holidays)) return saved;
  } catch {
    // Unreadable or blocked storage means that none are known yet.
  }
  return { holidays: [], at: 0 };
}

const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // It still works until the app closes.
  }
};

/** US holidays, from a copy on this device that is replaced once a day. A failure says nothing: holidays are extra. */
export function useHolidays(backend: Backend) {
  const [holidays, setHolidays] = useState(() => read().holidays);
  const [choice, setChoice] = useState<HolidayChoice>(() => HOLIDAY_CHOICES.find(([value]) => value === localStorage.getItem(CHOICE_KEY))?.[0] ?? 'all');

  useEffect(() => {
    const run = async () => {
      const age = Date.now() - read().at;
      if (document.visibilityState !== 'visible' || (age >= 0 && age < FRESH_MS)) return;
      try {
        const fresh = await backend.listHolidays();
        setHolidays(fresh);
        save(KEY, JSON.stringify({ holidays: fresh, at: Date.now() }));
      } catch {
        // The last copy stays.
      }
    };
    void run();
    const timer = setInterval(run, CHECK_MS);
    document.addEventListener('visibilitychange', run);
    addEventListener('online', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      removeEventListener('online', run);
    };
  }, [backend]);

  const choose = (next: HolidayChoice) => {
    setChoice(next);
    save(CHOICE_KEY, next);
  };
  return { names: useMemo(() => namesByDay(holidays, choice), [holidays, choice]), choice, choose };
}
export type FamilyHolidays = ReturnType<typeof useHolidays>;
