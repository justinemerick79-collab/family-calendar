import type { CalEvent } from '../functions/src/types';
import { eventsOn, format, type Day } from './dates';
import { EventChip } from './EventChip';

interface Props {
  days: Day[];
  events: CalEvent[];
  today: Day;
  onDay: (day: Day) => void;
  onEvent: (event: CalEvent) => void;
}

/** Seven columns of cards in time order; on phones, seven stacked days. */
export function WeekView({ days, events, today, onDay, onEvent }: Props) {
  return (
    <div className="week">
      {days.map((day) => (
        <section key={day} className={`week-day${day === today ? ' today' : ''}`} onClick={() => onDay(day)}>
          <button className="week-head" aria-label={format(day, { weekday: 'long', month: 'long', day: 'numeric' })}>
            <span>{format(day, { weekday: 'short' })}</span> <b>{Number(day.slice(8))}</b>
          </button>
          <div className="cards">
            {eventsOn(events, day).map((e) => (
              <EventChip key={e.id} event={e} onClick={() => onEvent(e)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
