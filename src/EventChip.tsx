import type { CalEvent } from '../functions/src/types';
import { colorOf } from './categories';
import { formatTime, toTime } from './dates';

export const startLabel = (event: CalEvent) => (event.allDay ? 'All day' : formatTime(toTime(new Date(event.start))));

/** `compact` is one line for month cells; otherwise a card. */
export function EventChip({ event, compact, onClick }: { event: CalEvent; compact?: boolean; onClick: () => void }) {
  const { fill, text } = colorOf(event.colorId);
  return (
    <button
      className={compact ? 'chip compact' : 'chip'}
      style={{ background: fill, color: text }}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {!(compact && event.allDay) && <span className="when">{startLabel(event)}</span>} <span className="what">{event.title}</span>
      {!compact && event.location && <span className="where">{event.location}</span>}
    </button>
  );
}
