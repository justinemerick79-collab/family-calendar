import { useEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { planOf, type Plan } from './coming';
import type { Day } from './dates';
import { useList } from './useList';

const KEY = 'family-calendar-coming';
const FRESH_MS = 3_600_000;
/** Also the wait before a new try after a failure. */
const CHECK_MS = 5 * 60_000;

/** `version` = the changes that this copy knows. */
interface Copy { events: CalEvent[]; at: number; version: string }

function read(): Copy {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(saved?.events)) return saved;
  } catch {
    // Unreadable or blocked storage means that none are known yet.
  }
  return { events: [], at: 0, version: '' };
}
export const clearSavedComing = () => localStorage.removeItem(KEY);

/** Another device that saves a counted event writes the time in its plan. So the others read it at once, and not after an hour. */
const versionOf = (plans: Plan[]) => plans.map((p) => `${p.id}:${p.changedAt ?? 0}`).sort().join();

/** The events that count their days, from a copy on this device, and what the family adds to them. A failure to read them says nothing: the copy stays. */
export function useComing(backend: Backend) {
  const { items: plans, error, run } = useList(backend, 'plans');
  const [copy, setCopy] = useState(read);
  const known = useRef(copy);
  const latest = useRef(0);
  // Undefined = not known yet, so wait. With no answer at all, the hour decides.
  const version = plans ? versionOf(plans) : error ? null : undefined;

  useEffect(() => {
    if (version === undefined) return;
    const load = async () => {
      const age = Date.now() - known.current.at;
      if (document.visibilityState !== 'visible' || (age >= 0 && age < FRESH_MS && (version === null || version === known.current.version))) return;
      const mine = ++latest.current;
      try {
        const events = await backend.listComingUp();
        // A newer request has started since, so this answer may be out of date.
        if (mine !== latest.current) return;
        known.current = { events, at: Date.now(), version: version ?? known.current.version };
        setCopy(known.current);
        localStorage.setItem(KEY, JSON.stringify(known.current));
      } catch {
        // The last copy stays, or it cannot be kept after the app closes.
      }
    };
    void load();
    const timer = setInterval(load, CHECK_MS);
    document.addEventListener('visibilitychange', load);
    addEventListener('online', load);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
      removeEventListener('online', load);
    };
  }, [backend, version]);

  return {
    events: copy.events,
    plans,
    error,
    /** After a counted event was saved here. */
    changed: ({ id, ...fields }: Pick<Plan, 'id' | 'gifts'>) => run(backend.savePlan(id, { ...fields, changedAt: Date.now() })),
    /** After it was deleted here, with all its dates. */
    deleted: (id: string) => void (plans?.some((p) => p.id === id) && run(backend.removeItems('plans', [id]))),
    /** `day` = nothing more to do for this date. null = remind us again. */
    setDone: (id: string, day: Day | null) => run(backend.savePlan(id, { doneFor: day })),
    planOf: (event: CalEvent) => planOf(plans, event),
  };
}
export type ComingEvents = ReturnType<typeof useComing>;
