import type { CalEvent } from '../functions/src/types';
import { eventsOn, toDay, type Day } from './dates';
import type { Person } from './lists';

export const DAY_MINUTES = 24 * 60;
/** A shorter event still gets the height of one line, so it can share the width with the next one. */
const LEAST_MINUTES = 30;

/** The time on the clock, as minutes from midnight. On the day of a clock change this is not the time that has passed. */
export const minutesOf = (at: Date) => at.getHours() * 60 + at.getMinutes();

/** All-day events, and events of 24 hours or more, have no place between the hours. */
export const isLong = (e: CalEvent) => e.allDay || Date.parse(e.end) - Date.parse(e.start) >= DAY_MINUTES * 60_000;

export interface Column {
  /** null = the whole family. */
  person: Person | null;
  events: CalEvent[];
}

/** The events of each person, after those of the whole family. An event for two people is in both columns. */
export function columnsOf(events: CalEvent[], people: Person[]): Column[] {
  // An event of only removed people belongs to nobody here, and must not get lost.
  const shared = events.filter((e) => !people.some((p) => e.people?.includes(p.id)));
  return [{ person: null, events: shared }, ...people.map((person) => ({ person, events: events.filter((e) => e.people?.includes(person.id)) }))];
}

export interface Block {
  event: CalEvent;
  /** Minutes from midnight, and the height in minutes. */
  top: number;
  height: number;
  /** Its place from the left, in a row of `of` places. */
  lane: number;
  of: number;
}

/** Where each event of a day stands between the hours. Events at the same time share the width. */
export function blocksOf(events: CalEvent[], day: Day): Block[] {
  const blocks = eventsOn(events, day).filter((e) => !isLong(e)).map((event): Block => {
    const [start, end] = [new Date(event.start), new Date(event.end)];
    const from = toDay(start) < day ? 0 : minutesOf(start);
    const until = toDay(end) > day ? DAY_MINUTES : minutesOf(end);
    // When the clock goes back, an event can end at an earlier time than it starts.
    const height = Math.max(until - from, LEAST_MINUTES);
    return { event, top: Math.min(from, DAY_MINUTES - height), height, lane: 0, of: 1 };
  }).sort((a, b) => a.top - b.top || b.height - a.height);

  // A group is a chain of events that touch each other in time. It has as many places as it needs, and all in it are equally wide.
  let group: Block[] = [];
  let groupEnd = 0;
  let ends: number[] = [];
  for (const block of blocks) {
    if (block.top >= groupEnd) [group, ends] = [[], []];
    const free = ends.findIndex((end) => end <= block.top);
    block.lane = free < 0 ? ends.length : free;
    ends[block.lane] = block.top + block.height;
    group.push(block);
    group.forEach((b) => (b.of = ends.length));
    groupEnd = Math.max(...ends);
  }
  return blocks;
}
