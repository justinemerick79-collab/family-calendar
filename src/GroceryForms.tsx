import { messageOf } from './backend';
import { useEffect, useRef, useState } from 'react';
import type { CalEvent } from '../functions/src/types';
import { toDay, type Day, shortDay } from './dates';
import { endOf, isSame, listName, NEEDS, readTyped, runTime, type Grocery, type GroceryList } from './grocery';
import { useUnsaved } from './left';
import { DateField } from './Pickers';
import { Sheet } from './Sheet';
import { useTemporary } from './useTemporary';

/** What the field says about the last word. `again` adds it anyway. */
export interface Notice { text: string; again?: () => void }
const NOTICE_MS = 8000;
/** Long enough to answer. */
const ASK_MS = 60_000;

export const itemCount = (n: number) => `${n} item${n === 1 ? '' : 's'}`;

/** "Eggs is already on Sat, Jan 2" */
export const alreadyOn = (text: string, list: GroceryList, lists: GroceryList[]) => `${text} is already on ${list.run && !list.name ? runTime(list.run) : listName(list, lists)}`;

/** The field for a new item, ready for the next one at once. Its button comes with the first letter, so that an empty field has nothing to press. */
export function AddItem({ label, text, onText, onAdd }: { label: string; text: string; onText: (text: string) => void; onAdd: (text: string) => Notice | null }) {
  const [notice, setNotice] = useTemporary<Notice | null>(null, (n) => (n?.again ? ASK_MS : NOTICE_MS));
  const field = useRef<HTMLInputElement>(null);
  return (
    <>
      <form
        className="add-item"
        onSubmit={(e) => {
          e.preventDefault();
          const item = text.trim();
          if (item) setNotice(onAdd(item));
          onText('');
          field.current?.focus();
        }}
      >
        <input ref={field} aria-label={label} placeholder="Add an item" maxLength={200} enterKeyHint="done" value={text} onChange={(e) => onText(e.target.value)} />
        {text.trim() && <button className="primary">Add</button>}
      </form>
      {notice && (
        <div className="notice" role="status">
          <span>{notice.text}</span>
          {notice.again && <button onClick={() => { notice.again!(); setNotice(null); field.current?.focus(); }}>Add anyway</button>}
        </div>
      )}
    </>
  );
}

function Ends({ value, onChange }: { value: Day; onChange: (day: Day) => void }) {
  return (
    <div className="field" role="group" aria-label="Ends">Ends
      <div className="when-row"><DateField label="Ends" value={value} onChange={onChange} /></div>
      <p>Then it goes to Archived lists. What nobody bought goes back to {NEEDS}.</p>
    </div>
  );
}

const problemOf = (name: string, ends: Day, today: Day) => (!name.trim() ? 'Type a name.' : ends < today ? 'The end date is in the past.' : '');

/** A new list with its items, in one step. `moved` = items from another list, `texts` = from the archive. */
export function NewList({ today, items, lists, moved, texts, onClose, onSave }: {
  today: Day; items: Grocery[]; lists: GroceryList[]; moved: Grocery[]; texts: string[]; onClose: () => void;
  onSave: (name: string, ends: Day, texts: string[], moved: Grocery[]) => void;
}) {
  const [name, setName] = useState('');
  const [ends, setEnds] = useState(endOf(today));
  const [entries, setEntries] = useState<{ text: string; from?: Grocery }[]>(() => [...moved.map((from) => ({ text: from.text, from })), ...texts.map((text) => ({ text }))]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  useUnsaved([name, ends, entries, text]);

  const read = (typed: string): { entries: typeof entries; notice: Notice | null } => {
    if (entries.some((e) => isSame(e.text, typed))) return { entries, notice: { text: `${typed} is here already` } };
    const found = readTyped(typed, undefined, items, lists);
    if (found.kind === 'take') return { entries: [...entries, { text: found.item.text, from: found.item }], notice: { text: `Moves here from ${NEEDS}` } };
    return found.kind === 'other'
      ? { entries, notice: { text: alreadyOn(typed, found.list, lists), again: () => setEntries((now) => [...now, { text: typed }]) } }
      : { entries: [...entries, { text: typed }], notice: null };
  };
  const save = () => {
    const problem = problemOf(name, ends, today);
    if (problem) return setError(problem);
    // A word that is still in the field counts too.
    const last = text.trim();
    const typed = last ? read(last) : { entries, notice: null };
    if (typed.notice?.again) typed.entries = [...entries, { text: last }];
    onSave(name.trim(), ends, typed.entries.filter((e) => !e.from).map((e) => e.text), typed.entries.flatMap((e) => e.from ?? []));
  };
  return (
    <Sheet title="New list" onClose={onClose} action={<button className="primary" onClick={save}>Save</button>}>
      {error && <p className="banner" role="alert">{error}</p>}
      <label className="field">List name
        <input value={name} maxLength={200} enterKeyHint="next" onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="field" role="group" aria-label="Items">Items
        <AddItem label="Add an item to the new list" text={text} onText={setText} onAdd={(typed) => {
          const { entries: next, notice } = read(typed);
          setEntries(next);
          return notice;
        }} />
        {entries.length > 0 && (
          <ul className="new-items rows">
            {/* The last one is next to the field, where the person looks. */}
            {[...entries].reverse().map((e) => (
              <li key={e.from?.id ?? e.text}>
                <span className="text">{e.text}</span>
                <button aria-label={`Take out ${e.text}`} onClick={() => setEntries(entries.filter((other) => other !== e))}>×</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Ends value={ends} onChange={setEnds} />
    </Sheet>
  );
}

/** The name and the end date. The end date of a run comes from its event. */
export function EditList({ today, list, onClose, onSave }: { today: Day; list: GroceryList; onClose: () => void; onSave: (name: string, ends: Day) => void }) {
  const [name, setName] = useState(list.name);
  const [ends, setEnds] = useState(list.ends);
  const [error, setError] = useState('');
  useUnsaved([name, ends]);
  const save = () => {
    const problem = list.run ? '' : problemOf(name, ends, today);
    if (problem) setError(problem);
    else onSave(name.trim(), ends);
  };
  return (
    <Sheet title="Edit list" onClose={onClose} action={<button className="primary" onClick={save}>Save</button>}>
      {error && <p className="banner" role="alert">{error}</p>}
      <label className="field">List name
        <input value={name} maxLength={200} enterKeyHint="done" placeholder={list.run ? listName({ ...list, name: '' }) : ''} onChange={(e) => setName(e.target.value)} />
      </label>
      {!list.run && <Ends value={ends} onChange={setEnds} />}
    </Sheet>
  );
}

/** Where the chosen items go. */
export function ListChoice({ title, choices, lists, onClose, onChoose, onNew }: { title: string; choices: (GroceryList | null)[]; lists: GroceryList[]; onClose: () => void; onChoose: (list: GroceryList | null) => void; onNew: () => void }) {
  return (
    <Sheet kind="card" title={title} onClose={onClose}>
      <div className="answers">
        {choices.map((l) => <button key={l?.id ?? ''} onClick={() => onChoose(l)}><span className="clamp">{listName(l, lists)}</span></button>)}
        <button onClick={onNew}>+ New list</button>
      </div>
    </Sheet>
  );
}

/** Before a list goes away with items, or with a run on the calendar. */
export function DeleteList({ list, lists, count, online, readEvent, onClose, onDelete }: {
  list: GroceryList; lists: GroceryList[]; count: number; online: boolean;
  readEvent: (id: string) => Promise<CalEvent | null>; onClose: () => void;
  /** `event` = the one to delete too. */
  onDelete: (keepItems: boolean, event: CalEvent | null) => Promise<void>;
}) {
  const [event, setEvent] = useState<CalEvent | null>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const read = useRef(readEvent);
  const runId = list.run?.event;
  useEffect(() => {
    if (!runId || !online) return;
    let isHere = true;
    read.current(runId).then((found) => isHere && setEvent(found), (e: Error) => isHere && setError(e.message));
    return () => void (isHere = false);
  }, [runId, online]);

  const repeats = Boolean(event && (event.repeat !== 'none' || event.seriesId));
  const waits = busy || (runId !== undefined && (!online || event === undefined));
  const remove = async (keepItems: boolean) => {
    setBusy(true);
    setError('');
    try {
      await onDelete(keepItems, repeats ? null : event ?? null);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };
  const name = listName(list, lists);
  return (
    <Sheet kind="ask" title={count ? `Delete ${name} and its ${itemCount(count)}?` : `Delete ${name}?`} onClose={onClose}>
      {error && <p className="banner" role="alert">{error}</p>}
      {runId && (
        <p>{!online ? 'Offline. A list with a run can be deleted when the connection is back.'
          : event === undefined ? (error ? '' : 'Looking at the calendar…')
          : repeats ? 'The run repeats, so it stays on the calendar.'
          : event && `This also deletes the grocery run on ${shortDay(event.allDay ? event.start : toDay(new Date(event.start)))} from the calendar.`}</p>
      )}
      <div className="answers">
        <button className="danger" disabled={waits} onClick={() => remove(false)}>{count ? 'Delete list and items' : 'Delete list'}</button>
        {count > 0 && <button disabled={waits} onClick={() => remove(true)}>Keep the items<small>They go to {NEEDS}</small></button>}
        <button disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
