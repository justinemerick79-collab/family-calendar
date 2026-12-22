import type { CalEvent } from '../functions/src/types';
import { eventsOn, format, type Day } from './dates';
import { EventChip } from './EventChip';
import { Sheet } from './Sheet';

export function DaySheet({ online, now, day, events, onClose, onEvent, onAdd }: { online: boolean; now: Date; day: Day; events: CalEvent[]; onClose: () => void; onEvent: (e: CalEvent) => void; onAdd: () => void }) {
  const list = eventsOn(events, day);
  return (
    <Sheet title={format(day, { weekday: 'long', month: 'long', day: 'numeric' })} onClose={onClose} action={<button className="primary" disabled={!online} onClick={onAdd}>+ Add</button>}>
      <div className="cards">
        {list.map((e) => (
          <EventChip key={e.id} event={e} now={now} onClick={() => onEvent(e)} />
        ))}
        {list.length === 0 && <p className="quiet">Nothing planned.</p>}
      </div>
    </Sheet>
  );
}
