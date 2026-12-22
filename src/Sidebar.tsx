import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import { ChoreList } from './ChoreList';
import { eventsOn, format, toDay } from './dates';
import { EventChip } from './EventChip';
import { GroceryList } from './GroceryList';
import type { ListName } from './lists';
import { NoteList } from './NoteList';

export const LISTS: [ListName, string][] = [['grocery', 'Groceries'], ['chores', 'Chores'], ['notes', 'Notes']];

interface Props {
  backend: Backend;
  now: Date;
  events: CalEvent[] | undefined;
  onEvent: (e: CalEvent) => void;
  list: ListName;
  onList: (list: ListName) => void;
}

/** Clock, today's events and one shared list at a time. */
export function Sidebar({ backend, now, events, onEvent, list, onList }: Props) {
  const today = toDay(now);
  const all = eventsOn(events ?? [], today);
  // Finished events make way for what is still to come.
  const todays = all.filter((e) => e.allDay || new Date(e.end) > now);
  return (
    <aside className="sidebar">
      <div className="today-part">
        <p className="clock">{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>
        <p className="date">{format(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h2>Today</h2>
        <div className="cards">
          {todays.map((e) => (
            <EventChip key={e.id} event={e} onClick={() => onEvent(e)} />
          ))}
          {events && todays.length === 0 && <p className="quiet">{all.length ? 'Nothing else today.' : 'Nothing planned.'}</p>}
        </div>
      </div>
      <div className="lists-part">
        <div className="tabs" role="group" aria-label="Lists">
          {LISTS.map(([name, label]) => (
            <button key={name} aria-pressed={list === name} onClick={() => onList(name)}>{label}</button>
          ))}
        </div>
        {list === 'grocery' && <GroceryList backend={backend} />}
        {list === 'chores' && <ChoreList backend={backend} today={today} />}
        {list === 'notes' && <NoteList backend={backend} />}
      </div>
    </aside>
  );
}
