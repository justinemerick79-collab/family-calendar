import type { CalEvent } from '../functions/src/types';
import { addDays, dayOfMonth, daysFrom, eventsOn, format, longDay, weekRange, type Day } from './dates';
import { EventChip } from './EventChip';

interface Props {
  days: Day[];
  events: CalEvent[];
  today: Day;
  now: Date;
  onDay: (day: Day) => void;
  onEvent: (event: CalEvent) => void;
  /** Not there when offline. */
  onAdd: ((day: Day) => void) | undefined;
  onNext: () => void;
}

/** Two rows of four boxes, with the cards in time order. The last box goes to the next week. On phones, the days are one column. */
export function WeekView({ days, events, today, now, onDay, onEvent, onAdd, onNext }: Props) {
  return (
    <div className="week">
      {days.map((day) => ({ day, list: eventsOn(events, day) })).map(({ day, list }) => (
        <section key={day} className={`week-day${day === today ? ' today' : day < today ? ' past' : ''}`} onClick={() => (onAdd ?? onDay)(day)}>
          <button className="week-head" aria-label={longDay(day)} onClick={(e) => { e.stopPropagation(); onDay(day); }}>
            <span>{format(day, { weekday: 'short' })}</span> <b>{dayOfMonth(day)}</b>
            <small>{list.length > 0 && `${list.length} event${list.length === 1 ? '' : 's'}`}</small>
          </button>
          <div className="cards">
            {list.map((e) => (
              <EventChip key={e.id} event={e} now={now} onClick={() => onEvent(e)} />
            ))}
          </div>
        </section>
      ))}
      <button className="week-head week-next" onClick={onNext}>Next week ›<small>{weekRange(daysFrom(addDays(days.at(-1)!, 1), 7))}</small></button>
    </div>
  );
}
