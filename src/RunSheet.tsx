import { useState } from 'react';
import type { PlaceSearch } from '../functions/src/types';
import type { Backend } from './backend';
import { formProblem, moveStart, newForm, toDraft, type Day, type EventForm } from './dates';
import { eventTitle, listName, type Grocery, type GroceryList, type RunTime } from './grocery';
import { useUnsaved } from './left';
import { newEventId } from './lists';
import { Who } from './People';
import { DateField, TimeField } from './Pickers';
import { PlaceField } from './PlaceField';
import { Sheet } from './Sheet';

/** Plans a grocery run: a normal event on the calendar. `list` = the list that goes with it, or null for items from "Items we need". */
export function RunSheet({ backend, online, near, today, list, items, onClose, onSaved }: {
  backend: Backend; online: boolean; near: PlaceSearch['near']; today: Day; list: GroceryList | null; items: Grocery[];
  onClose: () => void;
  /** The event is on the calendar. `chosen` = the IDs of the items to move. */
  onSaved: (event: RunTime, chosen: string[], people: string[], openedAt: number) => void;
}) {
  const [openedAt] = useState(Date.now);
  const [form, setForm] = useState<EventForm>(() => ({ ...newForm(today, new Date()), title: eventTitle(list) }));
  const [chosen, setChosen] = useState(() => (list ? [] : items.map((i) => i.id)));
  // The same one for a second try, so that it cannot make two events.
  const [id] = useState(newEventId);
  const [busy, setBusy] = useState(false);
  const [waits, setWaits] = useState(false);
  const [error, setError] = useState('');
  useUnsaved([form, chosen]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const problem = formProblem(form);
      if (problem) throw new Error(problem);
      const draft = toDraft(form, Intl.DateTimeFormat().resolvedOptions().timeZone);
      await backend.saveEvent({ id, isNew: true, draft });
      onSaved({ id, ...draft }, chosen, form.people, openedAt);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  const start = (day: Day, time: string) => setForm(moveStart(form, day, time));
  return (
    <Sheet
      title="Plan a run"
      onClose={onClose}
      action={<button className="primary" disabled={busy || waits || !online} onClick={save}>{busy ? 'Saving…' : online ? 'Save' : 'Offline'}</button>}
    >
      {error && <p className="banner" role="alert">{error}</p>}
      <div className="field" role="group" aria-label="Day">Day
        <div className="when-row">
          <DateField label="Day" value={form.startDay} onChange={(day) => start(day, form.startTime)} />
          {!form.allDay && <TimeField label="Time" value={form.startTime} onChange={(time) => start(form.startDay, time)} />}
        </div>
      </div>
      <div className="field"><button className="toggle" role="switch" aria-checked={form.allDay} onClick={() => setForm({ ...form, allDay: !form.allDay })}>All day<b>{form.allDay ? 'Yes' : 'No'}</b></button></div>
      <Who label="Who goes" nobody="Whole family" value={form.people} onChange={(people) => setForm({ ...form, people })} />
      <PlaceField label="Store" backend={backend} near={near} value={form.location} onChange={(location) => setForm((last) => ({ ...last, location }))} onWait={setWaits} />
      {list ? <p className="quiet"><span className="clamp">All items go with the run: {listName(list)}</span></p> : <ItemChoice items={items} chosen={chosen} onChange={setChosen} />}
    </Sheet>
  );
}

/** Items to choose, with one button for all. */
function ItemChoice({ items, chosen, onChange }: { items: Grocery[]; chosen: string[]; onChange: (ids: string[]) => void }) {
  if (items.length === 0) return <p className="quiet">No items yet. They can come later.</p>;
  const isAll = items.every((i) => chosen.includes(i.id));
  return (
    <div className="field" role="group" aria-label="Items">Items
      <div className="options"><button aria-pressed={isAll} onClick={() => onChange(isAll ? [] : items.map((i) => i.id))}>Select all</button></div>
      <ul className="item-choice list">
        {items.map((i) => {
          const isChosen = chosen.includes(i.id);
          return (
            <li key={i.id}>
              <button className="check choice" role="checkbox" aria-checked={isChosen} onClick={() => onChange(isChosen ? chosen.filter((id) => id !== i.id) : [...chosen, i.id])}>
                <span className="box" aria-hidden="true">{isChosen && '✓'}</span>
                <span className="text">{i.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
