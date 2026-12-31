import { createContext, useMemo } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { choreTimeAt, countChores, type ChoreCount } from './choreTime';
import { readChore, type HasSchool } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';

/** `on` = the chore time of this moment. `count` = the chores of today, or null until they are known. */
export interface ChoreTime { on: CalEvent | null; count: ChoreCount | null }
export const ChoreTimeContext = createContext<ChoreTime>({ on: null, count: null });

/** For the calendar, Today and Tasks: is it chore time, and how far are the chores. */
export function useChoreTime(backend: Backend, people: Person[], hasSchool: HasSchool, todays: CalEvent[] | undefined, now: Date, today: Day): ChoreTime {
  const { items } = useList(backend, 'chores');
  const { records } = useChoreLog(backend, today);
  const count = useMemo(
    () => (items && records ? countChores(items.map((c) => readChore(c, people)), people, new Map(records.map((r) => [r.id, r])), hasSchool, today) : null),
    [items, records, people, hasSchool, today],
  );
  const on = choreTimeAt(todays ?? [], now);
  return useMemo(() => ({ on, count }), [on, count]);
}
