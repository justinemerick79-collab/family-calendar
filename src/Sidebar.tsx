import type { CalEvent } from '../functions/src/types';
import { eventsOn, format, toDay } from './dates';
import { EventChip } from './EventChip';

/** Clock and today's events. Phase 3 adds the lists here. */
export function Sidebar({ now, events, onEvent }: { now: Date; events: CalEvent[] | undefined; onEvent: (e: CalEvent) => void }) {
  const today = toDay(now);
  const list = eventsOn(events ?? [], today);
  return (
    <aside className="sidebar">
      <p className="clock">{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>
      <p className="date">{format(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      <h2>Today</h2>
      <div className="cards">
        {list.map((e) => (
          <EventChip key={e.id} event={e} onClick={() => onEvent(e)} />
        ))}
        {events && list.length === 0 && <p className="quiet">Nothing planned.</p>}
      </div>
    </aside>
  );
}
