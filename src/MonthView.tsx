import { useContext, useEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import { colorOf } from './categories';
import { addDays, dayOfMonth, eventDays, eventsOn, format, longDay, type Day } from './dates';
import { EventChip } from './EventChip';
import { Holiday } from './Holiday';
import { HolidayContext } from './useHolidays';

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
  const holidays = useContext(HolidayContext);
  const grid = useRef<HTMLDivElement>(null);
  const room = useRoom(grid, rows);
  const linesOf = (list: CalEvent[]) => (list.length > most(room) ? list.slice(0, Math.max(0, most(room) - 1)) : list);
  return (
    <div className="month">
      <div className="weekdays" aria-hidden="true">
        {days.slice(0, 7).map((d) => (
          <span key={d}>{format(d, { weekday: 'short' })}</span>
        ))}
      </div>
      <div className="month-grid" ref={grid} style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {days.map((day, n) => {
          const list = barsFirst(eventsOn(events, day));
          const visible = linesOf(list);
          const before = n % 7 ? linesOf(barsFirst(eventsOn(events, addDays(day, -1)))) : [];
          const bars = visible.filter(isBar).length;
          const lines = visible.length < list.length ? 1 : linesEach(room, bars, visible.length - bars);
          const label = `${longDay(day)}, ${list.length} event${list.length === 1 ? '' : 's'}${holidays.has(day) ? `, ${holidays.get(day)}` : ''}`;
          return (
            <div key={day} className={`cell${day.startsWith(month) ? '' : ' outside'}${day === today ? ' today' : day < today ? ' past' : ''}`} onClick={() => onDay(day)}>
              <div className="cell-top">
                <Holiday day={day} />
                <button className="day-number" aria-label={label} aria-current={day === today ? 'date' : undefined}>
                  {dayOfMonth(day)}
                </button>
              </div>
              <div className="chips">
                {visible.map((e, line) => {
                  const { first, last } = eventDays(e);
                  // The bar says its name again in a new week, or where it moves to another line.
                  const joins = before[line]?.id === e.id;
                  return <EventChip key={e.id} event={e} now={now} compact={{ runsIn: first < day, runsOn: day < last, named: !joins, lines: isBar(e) ? 1 : lines }} onClick={() => onEvent(e)} />;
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

const isBar = (e: CalEvent) => {
  const { first, last } = eventDays(e);
  return first < last;
};
/** Bars at the top, or a taller event above one would break it between two days. */
const barsFirst = (list: CalEvent[]) => [...list.filter(isBar), ...list.filter((e) => !isBar(e))];

/** Heights in rem, with the space below. Keep them in step with .chips, .more and .chip.compact. */
const heightOf = (lines: number) => 1.15 * lines + 0.25;
const most = (room: number) => Math.max(1, Math.floor(room / heightOf(1)));
/** How many lines each event can use when all of them must fit. */
const linesEach = (room: number, bars: number, others: number) => [3, 2].find((n) => bars * heightOf(1) + others * heightOf(n) <= room) ?? 1;

/** The height for events in a cell, in rem. 2 px is the line between days, and 1.75rem is the day number and padding, as in .cell. */
function useRoom(grid: React.RefObject<HTMLDivElement | null>, rows: number) {
  const [room, setRoom] = useState(4.5);
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      setRoom((el.clientHeight / rows - 2) / rem - 1.75);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [grid, rows]);
  return room;
}
