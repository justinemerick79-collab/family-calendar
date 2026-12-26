import type { CSSProperties } from 'react';
import type { CalEvent } from '../functions/src/types';
import { colorOf } from './categories';
import { formatTime, isPast, shortTime, timeRange, toTime } from './dates';
import { Badges } from './People';

interface Props {
  event: CalEvent;
  now: Date;
  onClick: () => void;
  /** For a month cell. `runsIn` and `runsOn` join it to the day before and after; `named` is false where the bar only continues. */
  compact?: { runsIn: boolean; runsOn: boolean; named: boolean; lines: number };
}

/** An event, always in the same words: what, when, where, and whose. */
export function EventChip({ event, now, onClick, compact }: Props) {
  const past = isPast(event, now);
  const name = ['chip', compact && 'compact', compact?.runsIn && 'runs-in', compact?.runsOn && 'runs-on', past && 'past'].filter(Boolean).join(' ');
  const start = event.allDay ? null : toTime(new Date(event.start));
  return (
    <button
      className={name}
      style={{ '--fill': colorOf(event.colorId).fill, ...(compact && { '--lines': compact.lines }) } as CSSProperties}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {compact ? (
        <>
          <span className={compact.named ? 'line' : 'sr-only'}>
            <span className="what">{event.title}</span>
            {start && <><span className="when" aria-hidden="true">{shortTime(start)}</span><span className="sr-only">, {formatTime(start)}</span></>}
          </span>
          {compact.named && <Badges ids={event.people} />}
        </>
      ) : (
        <>
          <Badges ids={event.people} />
          <span className="what">{event.title}</span> <span className="when">{timeRange(event)}</span>
          {event.location && <span className="where">{event.location}</span>}
        </>
      )}
    </button>
  );
}
