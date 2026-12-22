import { useEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import { colorOf } from './categories';
import { eventsOn, format, type Day } from './dates';
import { EventChip } from './EventChip';

interface Props {
  days: Day[];
  month: string;
  events: CalEvent[];
  today: Day;
  onDay: (day: Day) => void;
  onEvent: (event: CalEvent) => void;
}

export function MonthView({ days, month, events, today, onDay, onEvent }: Props) {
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
        {days.map((day) => {
          const list = eventsOn(events, day);
          const visible = list.length > fits ? list.slice(0, Math.max(0, fits - 1)) : list;
          const label = `${format(day, { weekday: 'long', month: 'long', day: 'numeric' })}, ${list.length} event${list.length === 1 ? '' : 's'}`;
          return (
            <div key={day} className={`cell${day.startsWith(month) ? '' : ' outside'}${day === today ? ' today' : ''}`} onClick={() => onDay(day)}>
              <button className="day-number" aria-label={label} aria-current={day === today ? 'date' : undefined}>
                {Number(day.slice(8))}
              </button>
              <div className="chips">
                {visible.map((e) => (
                  <EventChip key={e.id} event={e} compact onClick={() => onEvent(e)} />
                ))}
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

/**
 * How many event lines fit in a cell at the current size. 6 px is the gap between cells, 1.65rem is the day number and padding,
 * and 1.4rem is one line. Keep them in step with .month-grid, .cell and .chip.compact.
 */
function useChipsThatFit(grid: React.RefObject<HTMLDivElement | null>, rows: number) {
  const [fits, setFits] = useState(3);
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const cell = (el.clientHeight - 6 * (rows - 1)) / rows;
      setFits(Math.max(1, Math.floor((cell - 1.65 * rem) / (1.4 * rem))));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [grid, rows]);
  return fits;
}
