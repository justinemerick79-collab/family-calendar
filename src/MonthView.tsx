import { useEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import { colorOf } from './categories';
import { addDays, eventDays, eventsOn, format, type Day } from './dates';
import { EventChip } from './EventChip';

interface Props {
  days: Day[];
  month: string;
  events: CalEvent[];
  today: Day;
  now: Date;
  onDay: (day: Day) => void;
  onEvent: (event: CalEvent) => void;
}

export function MonthView({ days, month, events, today, now, onDay, onEvent }: Props) {
  const rows = days.length / 7;
  const grid = useRef<HTMLDivElement>(null);
  const fits = useChipsThatFit(grid, rows);
  return (
    <div className="month">
      <div className="weekdays" aria-hidden="true">
        {days.slice(0, 7).map((d) => (
          <span key={d}>{format(d, { weekday: 'short' })}</span>
        ))}
      </div>
      <div className="month-grid" ref={grid} style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {days.map((day, n) => {
          const list = eventsOn(events, day);
          const visible = linesOf(list, fits);
          const before = n % 7 ? linesOf(eventsOn(events, addDays(day, -1)), fits) : [];
          const label = `${format(day, { weekday: 'long', month: 'long', day: 'numeric' })}, ${list.length} event${list.length === 1 ? '' : 's'}`;
          return (
            <div key={day} className={`cell${day.startsWith(month) ? '' : ' outside'}${day === today ? ' today' : day < today ? ' past' : ''}`} onClick={() => onDay(day)}>
              <button className="day-number" aria-label={label} aria-current={day === today ? 'date' : undefined}>
                {Number(day.slice(8))}
              </button>
              <div className="chips">
                {visible.map((e, line) => {
                  const { first, last } = eventDays(e);
                  // The bar says its name again in a new week, or where it moves to another line.
                  const joins = before[line]?.id === e.id;
                  return <EventChip key={e.id} event={e} now={now} compact={{ runsIn: first < day, runsOn: day < last, named: !joins }} onClick={() => onEvent(e)} />;
                })}
                {visible.length < list.length && <span className="more">+{list.length - visible.length} more</span>}
              </div>
              <div className="dots" aria-hidden="true">
                {list.slice(0, 4).map((e) => (
                  <i key={e.id} style={{ background: colorOf(e.colorId).dot }} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const linesOf = (list: CalEvent[], fits: number) => (list.length > fits ? list.slice(0, Math.max(0, fits - 1)) : list);

/**
 * How many event lines fit in a cell at the current size. 2 px is the line between days, 1.75rem is the day number and padding,
 * and 1.4rem is one line. Keep them in step with .month-grid, .cell and .chip.compact.
 */
function useChipsThatFit(grid: React.RefObject<HTMLDivElement | null>, rows: number) {
  const [fits, setFits] = useState(3);
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const cell = el.clientHeight / rows - 2;
      setFits(Math.max(1, Math.floor((cell - 1.75 * rem) / (1.4 * rem))));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [grid, rows]);
  return fits;
}
