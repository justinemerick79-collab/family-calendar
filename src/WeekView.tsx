import { useContext, useLayoutEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import { addDays, dayOfMonth, daysFrom, eventCount, eventsOn, format, longDay, pastLast, weekRange, type Day } from './dates';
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

/** Two rows of four boxes, with the cards in time order, and what is over at the end. The last box goes to the next seven days. On phones, the days are one column. */
export function WeekView({ days, events, today, now, onDay, onEvent, onAdd, onNext }: Props) {
  const nameOf = useDayName();
  const { only } = useContext(OnlyContext);
  return (
    <div className="week">
      {days.map((day) => ({ day, list: pastLast(eventsOn(events, day), now) })).map(({ day, list }) => ({ day, list, going: list.filter((e) => !isOut(e, only)).length })).map(({ day, list, going }) => (
        <section key={day} className={`week-day${day === today ? ' today' : day < today ? ' past' : ''}`} onClick={() => (onAdd ?? onDay)(day)}>
          <button className="week-head" aria-label={[longDay(day), nameOf(day)].filter(Boolean).join(', ')} onClick={(e) => { e.stopPropagation(); onDay(day); }}>
            <span>{format(day, { weekday: 'short' })}</span> <b>{dayOfMonth(day)}</b>
            <small><Holiday day={day} />{going > 0 && <span>{eventCount(going)}</span>}</small>
          </button>
          <Cards list={list} now={now} onEvent={onEvent} onMore={() => onDay(day)} />
        </section>
      ))}
      <button className="week-head week-next" onClick={onNext}>Next 7 days ›<small>{weekRange(daysFrom(addDays(days.at(-1)!, 1), 7))}</small></button>
    </div>
  );
}

/** The cards of one day. What has no room is behind "+3 more", so that no card is cut. On phones the day grows, and all have room. */
function Cards({ list, now, onEvent, onMore }: { list: CalEvent[]; now: Date; onEvent: (event: CalEvent) => void; onMore: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ shown, end }, setRoom] = useState({ shown: Infinity, end: 0 });
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const ends = [...el.querySelectorAll<HTMLElement>('.chip')].map((chip) => chip.offsetTop + chip.offsetHeight);
      // The browser rounds each of these numbers, so one pixel is not a cut.
      const room = el.clientHeight + 1;
      const more = 2 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      const fit = (ends.at(-1) ?? 0) <= room ? Infinity : ends.filter((bottom) => bottom + more <= room).length;
      const next = { shown: fit, end: ends[fit - 1] ?? 0 };
      setRoom((last) => (last.shown === next.shown && last.end === next.end ? last : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    // The cards too: they grow when the font comes in late, and the box does not.
    for (const part of [el, ...el.querySelectorAll('.chip')]) observer.observe(part);
    return () => observer.disconnect();
  }, [list]);
  return (
    <div className="cards" ref={box}>
      {list.map((e, i) => <EventChip key={e.id} event={e} now={now} noRoom={i >= shown} onClick={() => onEvent(e)} />)}
      {shown < list.length && <button className="week-more" style={{ top: end }} onClick={(e) => { e.stopPropagation(); onMore(); }}>+{list.length - shown} more</button>}
    </div>
  );
}
