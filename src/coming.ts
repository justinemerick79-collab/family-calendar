import type { CalEvent, Repeat } from '../functions/src/types';
import { daysBetween, eventDays, type Day } from './dates';
import { isRule } from './repeat';

/** What the family adds to a counted event. The ID is the ID of the event, or of its series. */
export interface Plan {
  id: string;
  /** Gift ideas. The wall never shows them. */
  gifts?: string;
  /** "All set" for this date, so that the next year comes back by itself. */
  doneFor?: Day | null;
  /** When the event was last saved here. Other devices then read the events again. */
  changedAt?: number;
}

export const planId = (event: Pick<CalEvent, 'id' | 'seriesId'>) => event.seriesId ?? event.id;
export const planOf = (plans: Plan[] | undefined, event: CalEvent) => plans?.find((p) => p.id === planId(event));

/** Only these have one next date that is worth the wait. */
export const canCount = (repeat: Repeat) => repeat === 'none' || (isRule(repeat) && repeat.unit === 'yearly');

export interface Coming { event: CalEvent; days: number }

/** What is next, with the nearest first. A series gives only its next date, and nothing on that day: then it is in "Today". */
export function comingUp(events: CalEvent[], plans: Plan[], today: Day): Coming[] {
  const next = new Map<string, { event: CalEvent; first: Day }>();
  for (const event of events) {
    const { first, last } = eventDays(event);
    const known = next.get(planId(event));
    if (event.remind && last >= today && (!known || first < known.first)) next.set(planId(event), { event, first });
  }
  return [...next.values()]
    .map(({ event, first }) => ({ event, first, days: daysBetween(today, first) }))
    .filter(({ event, first, days }) => days > 0 && (event.remind === 'all' || days <= event.remind!) && planOf(plans, event)?.doneFor !== first)
    .sort((a, b) => a.days - b.days || a.event.title.localeCompare(b.event.title))
    .map(({ event, days }) => ({ event, days }));
}

export const daysText = (days: number) => (days === 1 ? 'Tomorrow' : `in ${days} days`);
