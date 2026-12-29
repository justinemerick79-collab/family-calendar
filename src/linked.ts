import type { CalEvent, LinkedAnswer } from '../functions/src/types';
import type { Person } from './lists';

export interface LinkedCalendar {
  id: string;
  name: string;
  /** Empty = the whole family. */
  people: string[];
  colorId: string | null;
  /** The link can be private: it is only here, and never in a message or a log. */
  link: string;
  shown: boolean;
  /** The calendar has no fixed IDs. Null = it was empty, so the function checks this at the first event. */
  byTime: boolean | null;
  createdAt: number;
}

/** Everyone goes until this says no. `out` has each person who does not go, with the time that the event had when they said it. */
export interface NotGoing { id: string; calendar: string; out: Record<string, string> }

const FAMILY = 'family';
export const answerId = (calendar: string, key: string) => `${calendar}_${key}`;

/** The events of one calendar, as all views know them, with who does not go. */
export function toCalEvents(calendar: LinkedCalendar, { events }: Pick<LinkedAnswer, 'events'>, answers: Map<string, NotGoing>, people: Person[]): CalEvent[] {
  const own = people.filter((p) => !p.removed && calendar.people.includes(p.id)).sort((a, b) => a.createdAt - b.createdAt).map((p) => p.id);
  const who = own.length ? own : [FAMILY];
  return events.map(({ key, ...event }) => {
    const answer = answers.get(answerId(calendar.id, key));
    const out = who.filter((id) => answer?.out[id]);
    return {
      ...event, id: `linked_${answerId(calendar.id, key)}`, repeat: 'none',
      ...(calendar.colorId && { colorId: calendar.colorId }), ...(own.length && { people: own }),
      linked: { calendar: calendar.id, name: calendar.name, key, who, out, hasMoved: out.some((id) => answer!.out[id] !== event.start) },
    };
  });
}

/** True if nobody goes, or if the one person whose events show does not go. */
export const isOut = ({ linked }: CalEvent, only: Person | null): boolean =>
  Boolean(linked && (only && linked.who.includes(only.id) ? linked.out.includes(only.id) : linked.out.length === linked.who.length));

/** What a day of a month shows in `most` lines. One line is for "+2 more", but an event that nobody goes to never takes the line of another one. `list` has it last. */
export function linesOf(list: CalEvent[], most: number, only: Person | null): { visible: CalEvent[]; more: number } {
  if (list.length <= most) return { visible: list, more: 0 };
  if (list.filter((e) => !isOut(e, only)).length === most) return { visible: list.slice(0, most), more: 0 };
  const visible = list.slice(0, Math.max(0, most - 1));
  return { visible, more: list.length - visible.length };
}

/** Whose badges it has. If nobody goes, all of them stay, because the event is faded. */
export const goingOf = (event: CalEvent) => (event.linked && !isOut(event, null) ? event.people?.filter((id) => !event.linked!.out.includes(id)) : event.people);
