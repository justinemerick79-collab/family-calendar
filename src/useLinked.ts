import { useCallback, useMemo } from 'react';
import type { CalEvent, LinkedAnswer } from '../functions/src/types';
import type { Backend } from './backend';
import { eventDays, type Day } from './dates';
import { answerId, toCalEvents, type LinkedCalendar } from './linked';
import type { Person } from './lists';
import { useCopies } from './useCopies';
import { useList } from './useList';

const KEY = 'family-calendar-linked';
const FRESH_MS = 3_600_000;
/** Also the wait before a new try after a failure. */
const CHECK_MS = 10 * 60_000;
const OLD_MS = 48 * 3_600_000;

export const clearSavedLinked = () => localStorage.removeItem(KEY);

/** The linked calendars, their events, and who does not go. The events are a copy on this device: nobody saves them. */
export function useLinked(backend: Backend, people: Person[]) {
  const list = useList(backend, 'calendars');
  const answers = useList(backend, 'notGoing');
  // One with no name is only a link that a person is trying right now.
  const calendars = useMemo(() => list.items?.filter((c) => c.name).sort((a, b) => a.createdAt - b.createdAt), [list.items]);
  const load = useCallback((id: string) => backend.listLinkedEvents(id), [backend]);
  const { copyOf, remember } = useCopies<LinkedAnswer>(KEY, calendars, load, FRESH_MS, CHECK_MS);

  const events = useMemo(() => {
    const known = new Map(answers.items?.map((a) => [a.id, a]));
    return (calendars ?? []).filter((c) => c.shown).flatMap((c) => toCalEvents(c, copyOf(c)?.data ?? { events: [] }, known, people))
      .map((event) => ({ event, ...eventDays(event) }));
  }, [calendars, answers.items, copyOf, people]);
  const between = useCallback((from: Day, to: Day): CalEvent[] => events.filter((e) => e.first <= to && e.last >= from).map((e) => e.event), [events]);

  return {
    calendars: calendars ?? [], error: list.error || answers.error, run: list.run, copyOf, remember, between,
    /** The latest state of an event that is open. */
    find: (id: string) => events.find((e) => e.event.id === id)?.event,
    isOld: (c: LinkedCalendar) => Date.now() - (copyOf(c)?.at ?? c.createdAt) > OLD_MS,
    setGoing: ({ start, linked }: CalEvent, person: string, goes: boolean) =>
      answers.run(backend.setGoing(answerId(linked!.calendar, linked!.key), linked!.calendar, person, goes ? null : start)),
    remove(id: string) {
      list.run(backend.removeItems('calendars', [id]));
      const old = (answers.items ?? []).filter((a) => a.calendar === id).map((a) => a.id);
      if (old.length) answers.run(backend.removeItems('notGoing', old));
    },
  };
}
export type FamilyLinked = ReturnType<typeof useLinked>;
