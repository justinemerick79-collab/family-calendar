import { useContext, type ReactNode } from 'react';
import type { CalEvent } from '../functions/src/types';
import { eventsOn, longDay, type Day } from './dates';
import { EventChip } from './EventChip';
import { Holiday } from './Holiday';
import { OnlyContext } from './People';
import { Sheet } from './Sheet';

export function DaySheet({ online, now, day, events, dinner, onClose, onEvent, onAdd }: { online: boolean; now: Date; day: Day; events: CalEvent[]; dinner: ReactNode; onClose: () => void; onEvent: (e: CalEvent) => void; onAdd: () => void }) {
  const { only } = useContext(OnlyContext);
  const list = eventsOn(events, day);
  return (
    <Sheet kind="card" title={longDay(day)} onClose={onClose} action={<button className="primary" disabled={!online} onClick={onAdd}>+ Add</button>}>
      <Holiday day={day} where="full" />
      {dinner}
      {only && <p className="quiet">Only {only.name} and the whole family.</p>}
      <div className="cards">
        {list.map((e) => (
          <EventChip key={e.id} event={e} now={now} onClick={() => onEvent(e)} />
        ))}
        {list.length === 0 && <p className="quiet">Nothing planned.</p>}
      </div>
    </Sheet>
  );
}
