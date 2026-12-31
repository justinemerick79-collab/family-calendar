import { useContext, type CSSProperties } from 'react';
import type { CalEvent } from '../functions/src/types';
import { countText, isChoreTime } from './choreTime';
import { eventColor } from './eventColor';
import { eventDays, formatTime, isPast, shortTime, timeRange, toDay, toTime } from './dates';
import { ChoresIcon } from './Icons';
import { goingOf, isOut } from './linked';
import type { Person } from './lists';
import { Badges, OnlyContext, PeopleContext } from './People';
import { ChoreTimeContext } from './useChoreTime';

interface Props {
  event: CalEvent;
  now: Date;
  onClick: () => void;
  /** For a month cell. `runsIn` and `runsOn` join it to the day before and after; `named` is false where the bar only continues. */
  compact?: { runsIn: boolean; runsOn: boolean; named: boolean; lines: number };
  /** For a day with hours: its place and size. */
  block?: CSSProperties;
  /** It keeps its place, but nobody sees it. */
  noRoom?: boolean;
  /** In the column of one person, a badge says nothing new. */
  column?: Person | null;
}

/** An event, always in the same words: what, when, where, and whose. */
export function EventChip({ event, now, onClick, compact, block, noRoom, column }: Props) {
  const { only } = useContext(OnlyContext);
  const going = goingOf(event);
  const people = column ? [] : going;
  const out = isOut(event, column ?? only);
  const past = isPast(event, now);
  // A list with a time is one line that opens the list. It must not look like the event of a person.
  const chores = isChoreTime(event);
  const { count } = useContext(ChoreTimeContext);
  const done = chores && eventDays(event).first === toDay(now) ? countText(count) : '';
  const title = chores ? <><ChoresIcon />{event.title}</> : event.title;
  const name = ['chip', compact && 'compact', block && 'block', compact?.runsIn && 'runs-in', compact?.runsOn && 'runs-on', past && 'past', out && 'out', noRoom && 'no-room', chores && 'has-list'].filter(Boolean).join(' ');
  const { fill } = eventColor(going, useContext(PeopleContext));
  const start = event.allDay ? null : toTime(new Date(event.start));
  return (
    <button
      className={name}
      style={{ '--fill': fill, ...(compact && { '--lines': compact.lines }), ...block } as CSSProperties}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {out && <span className="sr-only">Not going: </span>}
      {compact ? (
        <>
          <span className={compact.named ? 'line' : 'sr-only'}>
            <span className="what">{title}</span>
            {start && <><span className="when" aria-hidden="true">{shortTime(start)}</span><span className="sr-only">, {formatTime(start)}</span></>}
          </span>
          {compact.named && <Badges ids={people} />}
        </>
      ) : (
        <>
          <Badges ids={people} />
          <span className="words">
            <span className="what">{title}</span> <span className="when">{timeRange(event)}</span>
            {/* The count stands where a place stands, so the line has the layout of an event with a place. */}
            {(done || event.location) && <span className="where">{done || event.location}</span>}
          </span>
        </>
      )}
    </button>
  );
}
