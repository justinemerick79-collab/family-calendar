import { createContext, useMemo } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { choreDays, choreTimeAt, choreTimes, countChores, type ChoreCount } from './choreTime';
import { readChore, type HasSchool, type IsChoreDay } from './chores';
import type { Day } from './dates';
import type { Person } from './lists';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';

/** `on` = the chore time of this moment. `count` = what the board has today, or null until it is known. `times` = the chore times of the next 7 days. */
export interface ChoreTime { on: CalEvent | null; count: ChoreCount | null; times: CalEvent[]; isChoreDay: IsChoreDay; /** False until the events of today are loaded. */ known: boolean }
const NEVER: IsChoreDay = () => false;
export const ChoreTimeContext = createContext<ChoreTime>({ on: null, count: null, times: [], isChoreDay: NEVER, known: false });

/** For the calendar, Today and Tasks: is it chore time, and how far are the chores. */
export function useChoreTime(backend: Backend, people: Person[], hasSchool: HasSchool, todays: CalEvent[] | undefined, now: Date, today: Day): ChoreTime {
  const { items } = useList(backend, 'chores');
  const { records } = useChoreLog(backend, today);
  const times = useMemo(() => choreTimes(todays ?? []), [todays]);
  const isChoreDay = useMemo<IsChoreDay>(() => {
    const days = choreDays(times);
    return (day) => days.has(day);
  }, [times]);
  const count = useMemo(
    () => (items && records ? countChores(items.map((c) => readChore(c, people)), people, new Map(records.map((r) => [r.id, r])), hasSchool, today, isChoreDay) : null),
    [items, records, people, hasSchool, today, isChoreDay],
  );
  const on = choreTimeAt(times, now);
  const known = todays !== undefined;
  return useMemo(() => ({ on, count, times, isChoreDay, known }), [on, count, times, isChoreDay, known]);
}
