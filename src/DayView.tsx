import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import { formatTime, pad, toTime, type Day } from './dates';
import { blocksOf, columnsOf, DAY_MINUTES, isLong, minutesOf } from './dayGrid';
import { EventChip } from './EventChip';
import { Holiday } from './Holiday';
import { Badge, byAge, OnlyContext, PeopleContext } from './People';
import { useWide } from './useWide';
import { isWall } from './wall';

interface Props {
  day: Day;
  today: Day;
  now: Date;
  /** Only those that touch this day. undefined = not loaded yet. */
  events: CalEvent[] | undefined;
  onEvent: (event: CalEvent) => void;
  /** Not there when offline. */
  onAdd: ((at: { time: string; people: string[] }) => void) | undefined;
  /** Goes up when someone asks for today, also if today shows already. */
  asked: number;
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
/** With no events, a day opens here. */
const MORNING = 7 * 60;
/** The wall goes back to the current hour after this long without a touch. */
const BACK_MS = 3 * 60_000;
/** In CSS pixels. Below this, words break into pieces. */
const LEAST_COLUMN = 120;
const HOURS_WIDTH = 80;

/** One day, hour by hour, with a column for the family and one for each person. Phones have one column for all. */
export function DayView({ day, today, now, events = [], onEvent, onAdd, asked }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const hours = useRef<HTMLDivElement>(null);
  // A tap opened this view.
  const touchedAt = useRef(Date.now());
  const { only } = useContext(OnlyContext);
  const people = useContext(PeopleContext).filter((p) => !p.removed && (!only || p.id === only.id)).sort(byAge);
  const width = useWidth(box);
  const single = !useWide() || (width - HOURS_WIDTH) / (people.length + 1) < LEAST_COLUMN;
  const columns = single ? [{ person: null, events }] : columnsOf(events, people);
  const isToday = day === today;

  const blocks = columns.map((c) => blocksOf(c.events, day));
  const start = isToday ? minutesOf(now) : Math.min(...blocks.flat().map((b) => b.top), DAY_MINUTES);
  const goTo = () => {
    if (!box.current || !head.current || !hours.current) return;
    const at = isToday ? start : Math.floor((start === DAY_MINUTES ? MORNING : start) / 60) * 60;
    const space = isToday ? (box.current.clientHeight - head.current.offsetHeight) / 3 : 0;
    box.current.scrollTop = (at / DAY_MINUTES) * hours.current.offsetHeight - space;
  };
  const loaded = events.length > 0;
  // Again when the first events come in, because another day opens at its first event.
  useLayoutEffect(goTo, [day, asked, isToday || loaded, single]);
  useEffect(() => {
    const touched = () => (touchedAt.current = Date.now());
    addEventListener('pointerdown', touched);
    return () => removeEventListener('pointerdown', touched);
  }, []);
  // `now` changes only each minute, and the way back must not wait for that.
  useEffect(() => {
    if (!isWall() || !isToday) return;
    const back = () => Date.now() - touchedAt.current > BACK_MS && goTo();
    back();
    const timer = setInterval(back, 5000);
    return () => clearInterval(timer);
  }, [now, isToday]);

  const long = columns.map((c) => c.events.filter(isLong));
  return (
    <div className="day" ref={box} role="region" aria-label="Hours" tabIndex={0} style={{ '--columns': columns.length } as React.CSSProperties}>
      <div className="day-head" ref={head}>
        <Holiday day={day} />
        {!single && (
          <div className="day-row day-names">
            {columns.map(({ person }) => <div key={person?.id ?? ''}>{person ? <><Badge person={person} /><span>{person.name}</span></> : <span>Family</span>}</div>)}
          </div>
        )}
        {long.some((list) => list.length > 0) && (
          <div className="day-row day-long">
            {long.map((list, i) => (
              <div key={columns[i]!.person?.id ?? ''}>
                {list.map((e) => <EventChip key={e.id} event={e} now={now} compact={{ runsIn: false, runsOn: false, named: true, lines: 1 }} column={columns[i]!.person} onClick={() => onEvent(e)} />)}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="day-row day-hours" ref={hours}>
        {HOURS.filter((h) => !isToday || !isUnderNow(h, minutesOf(now))).map((h) => <span key={h} className="hour" style={{ top: `${(h / 24) * 100}%` }}>{formatTime(`${h}:00`)}</span>)}
        {columns.map(({ person }, i) => (
          <div
            key={person?.id ?? ''}
            className="day-column"
            role="group"
            aria-label={single ? 'Events' : person?.name ?? 'Family'}
            onClick={(e) => {
              const { top, height } = e.currentTarget.getBoundingClientRect();
              const hour = Math.min(23, Math.max(0, Math.floor(((e.clientY - top) / height) * 24)));
              onAdd?.({ time: `${pad(hour)}:00`, people: person ? [person.id] : [] });
            }}
          >
            {blocks[i]!.map(({ event, top, height, lane, of }) => (
              <EventChip
                key={event.id}
                event={event}
                now={now}
                column={person}
                block={{ top: `${(top / DAY_MINUTES) * 100}%`, height: `${(height / DAY_MINUTES) * 100}%`, left: `${(lane / of) * 100}%`, width: `${100 / of}%` }}
                onClick={() => onEvent(event)}
              />
            ))}
          </div>
        ))}
        {isToday && <div className="now-line" style={{ top: `${(minutesOf(now) / DAY_MINUTES) * 100}%` }}><b>{formatTime(toTime(now)).slice(0, -3)}</b></div>}
      </div>
    </div>
  );
}

/** The mark for now would stand on the words of this hour. In minutes: half its height, and that and the height of the words. */
const isUnderNow = (hour: number, now: number) => now > hour * 60 - 12 && now < hour * 60 + 34;

function useWidth(box: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(Infinity);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [box]);
  return width;
}
