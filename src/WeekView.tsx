import type { CalEvent } from '../functions/src/types';
import { eventsOn, format, type Day } from './dates';
import { EventChip } from './EventChip';

interface Props {
  days: Day[];
  events: CalEvent[];
  today: Day;
  now: Date;
  onDay: (day: Day) => void;
  onEvent: (event: CalEvent) => void;
}

/** Seven columns of cards in time order; on phones, seven stacked days. */
export function WeekView({ days, events, today, now, onDay, onEvent }: Props) {
  return (
    <div className="week">
      {days.map((day) => ({ day, list: eventsOn(events, day) })).map(({ day, list }) => (
        <section key={day} className={`week-day${day === today ? ' today' : day < today ? ' past' : ''}`} onClick={() => onDay(day)}>
          <button className="week-head" aria-label={format(day, { weekday: 'long', month: 'long', day: 'numeric' })}>
            <span>{format(day, { weekday: 'short' })}</span> <b>{Number(day.slice(8))}</b>
            <small>{list.length > 0 && `${list.length} event${list.length === 1 ? '' : 's'}`}</small>
          </button>
          <div className="cards">
            {list.map((e) => (
              <EventChip key={e.id} event={e} now={now} onClick={() => onEvent(e)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
