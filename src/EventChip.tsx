import type { CSSProperties } from 'react';
import type { CalEvent } from '../functions/src/types';
import { colorOf } from './categories';
import { formatTime, isPast, timeRange, toTime } from './dates';
import { Badges } from './People';

interface Props {
  event: CalEvent;
  now: Date;
  onClick: () => void;
  /** One line for a month cell. `runsIn` and `runsOn` join it to the day before and after; `named` is false where the bar only continues. */
  compact?: { runsIn: boolean; runsOn: boolean; named: boolean };
}

/** An event, always in the same words: what, when, where, and whose. */
export function EventChip({ event, now, onClick, compact }: Props) {
  const { fill, ink } = colorOf(event.colorId);
  const past = isPast(event, now);
  const name = ['chip', compact && 'compact', compact?.runsIn && 'runs-in', compact?.runsOn && 'runs-on', past && 'past'].filter(Boolean).join(' ');
  return (
    <button
      className={name}
      style={{ '--fill': fill, ...(!past && { background: fill, color: ink }) } as CSSProperties}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {compact ? (
        <>
          <span className={compact.named ? 'line' : 'sr-only'}>{!event.allDay && <span className="when">{formatTime(toTime(new Date(event.start)))}</span>} {event.title}</span>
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
