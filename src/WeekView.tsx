import { useContext } from 'react';
import type { CalEvent } from '../functions/src/types';
import { addDays, dayOfMonth, daysFrom, eventCount, eventsOn, format, longDay, weekRange, type Day } from './dates';
import { EventChip } from './EventChip';
import { Holiday, useDayName } from './Holiday';
import { isOut } from './linked';
import { OnlyContext } from './People';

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

/** Two rows of four boxes, with the cards in time order. The last box goes to the next seven days. On phones, the days are one column. */
export function WeekView({ days, events, today, now, onDay, onEvent, onAdd, onNext }: Props) {
  const nameOf = useDayName();
  const { only } = useContext(OnlyContext);
  return (
    <div className="week">
      {days.map((day) => ({ day, list: eventsOn(events, day) })).map(({ day, list }) => ({ day, list, going: list.filter((e) => !isOut(e, only)).length })).map(({ day, list, going }) => (
        <section key={day} className={`week-day${day === today ? ' today' : day < today ? ' past' : ''}`} onClick={() => (onAdd ?? onDay)(day)}>
          <button className="week-head" aria-label={[longDay(day), nameOf(day)].filter(Boolean).join(', ')} onClick={(e) => { e.stopPropagation(); onDay(day); }}>
            <span>{format(day, { weekday: 'short' })}</span> <b>{dayOfMonth(day)}</b>
            <small><Holiday day={day} />{going > 0 && <span>{eventCount(going)}</span>}</small>
          </button>
          <div className="cards">
            {list.map((e) => (
              <EventChip key={e.id} event={e} now={now} onClick={() => onEvent(e)} />
            ))}
          </div>
        </section>
      ))}
      <button className="week-head week-next" onClick={onNext}>Next 7 days ›<small>{weekRange(daysFrom(addDays(days.at(-1)!, 1), 7))}</small></button>
    </div>
  );
}
