import { shortDay } from './dates';
import { useEffect, useRef, useState } from 'react';
import type { Day } from './dates';
import { isShopping, itemsIn, listName, NEEDS, newFor, newText, readTyped, runTime, type Grocery, type GroceryList } from './grocery';
import { AddItem, alreadyOn, itemCount, type Notice } from './GroceryForms';
import { TrashIcon } from './Icons';
import type { Groceries } from './useGroceries';
import { useTemporary } from './useTemporary';

const SHOW_MS = 2000;

/** One list, or "Items we need" with null. While its run is on, a tap crosses an item off. At all other times it selects the item. */
export function GroceryCard({ list, now, groceries, online, isShown, isStarting, onStart, onEnd, onPlan, onEdit, onDelete, onMove, onDay, onDone }: {
  list: GroceryList | null; now: Date; groceries: Groceries & { items: Grocery[]; lists: GroceryList[] }; online: boolean; isShown: boolean; isStarting: boolean;
  onStart: () => void; onEnd: () => void; onPlan: () => void; onEdit: () => void; onDelete: () => void;
  /** `after` = they moved, so nothing is selected any more. */
  onMove: (chosen: Grocery[], after: () => void) => void; onDay: (day: Day) => void; onDone: (label: string, back: () => void) => void;
}) {
  const { items, lists } = groceries;
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [asked, setAsked] = useState(false);
  const [found, setFound] = useTemporary('', SHOW_MS);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isShown) card.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isShown]);

  const name = listName(list, lists);
  const mine = itemsIn(list, items, lists);
  const open = mine.filter((i) => !i.done);
  const bought = mine.filter((i) => i.done);
  const fresh = list ? newFor(list, items, lists) : [];
  const shopping = isShopping(list, items, now);
  // Another person can move or remove one in the meantime.
  const chosen = mine.filter((i) => selected.includes(i.id));
  const selecting = asked || chosen.length > 0;
  const clear = () => {
    setSelected([]);
    setAsked(false);
  };

  const add = (typed: string): Notice | null => {
    const what = readTyped(typed, list, items, lists);
    const id = list?.id ?? null;
    if (what.kind === 'here') {
      setFound(what.item.id);
      if (what.item.done) groceries.tick(what.item);
      return { text: `${what.item.text} is here already` };
    }
    if (what.kind === 'take') {
      groceries.move([what.item], list);
      return { text: `Moved from ${NEEDS}` };
    }
    if (what.kind === 'other') return { text: alreadyOn(typed, what.list, lists), again: () => groceries.add(typed, id) };
    groceries.add(typed, id);
    return null;
  };

  const when = list && (list.run ? `run ${runTime(list.run)}` : `ends ${shortDay(list.ends)}`);
  const count = open.length ? itemCount(open.length) : 'Nothing needed';
  const about = shopping ? (open.length ? `${count} left` : 'All done') : when ? `${count}, ${when}` : count;

  return (
    <section className={`chore-group grocery-list${shopping ? ' shopping' : ''}`} aria-label={name} ref={card}>
      {shopping && (
        <p className="now-strip" style={{ '--done': `${mine.length ? (100 * bought.length) / mine.length : 0}%` } as React.CSSProperties}>
          Shopping now <b>{bought.length} of {mine.length}</b>
        </p>
      )}
      <div className="list-head">
        <h3>{list ? <button onClick={onEdit} aria-label={`${name}, edit`}><span className="clamp">{name}</span><span aria-hidden="true">⋯</span></button> : name}</h3>
        {list && !shopping && <button className="icon" onClick={onDelete} aria-label={`Delete ${name}`}><TrashIcon /></button>}
      </div>
      {/* The words and the buttons for selected items take the place of the usual ones, so that no item moves under a finger. */}
      {selecting ? (
        <div className="selecting" role="group" aria-label="Selected items">
          <p role="status">{chosen.length} selected</p>
          <div className="row">
            <button disabled={!chosen.length} onClick={() => onMove(chosen, clear)}>Move to</button>
            <button className="lose" disabled={!chosen.length} onClick={() => {
              onDone(chosen.length === 1 ? `Deleted ${chosen[0]!.text}.` : `Deleted ${chosen.length} items.`, groceries.remove(chosen));
              clear();
            }}>Delete</button>
            <button className="cancel" aria-label="Cancel" onClick={clear}>×</button>
          </div>
        </div>
      ) : <>
        <p className="quiet about">{about}</p>
        <div className="row">
          {shopping ? <>
            <button className="primary" onClick={onEnd}>End run</button>
            {mine.length > 0 && <button onClick={() => setAsked(true)}>Select</button>}
          </> : online ? <>
            {open.length > 0 && <button disabled={isStarting} onClick={onStart}>{isStarting ? 'Starting…' : 'Start now'}</button>}
            {list?.run ? <button onClick={() => onDay(list.run!.day)}>Show day</button> : <button onClick={onPlan}>Plan a run</button>}
          </> : <button disabled>Offline</button>}
        </div>
      </>}
      {list && fresh.length > 0 && (
        <div className="fresh" role="status">
          <p>{newText(fresh)}</p>
          <div className="row">
            <button onClick={() => groceries.answerNew(list, true)}>Add</button>
            <button onClick={() => groceries.answerNew(list, false)}>Not this time</button>
          </div>
        </div>
      )}
      <AddItem label={list ? `Add an item to ${name}` : 'Add an item'} text={text} onText={setText} onAdd={add} />
      <ul className="rows">
        {mine.map((item) => (
          <li key={item.id} className={item.id === found ? 'found' : undefined}>
            {shopping && !selecting ? (
              <button className="check" role="checkbox" aria-checked={item.done} onClick={() => groceries.tick(item)}>
                <span className="box" aria-hidden="true">{item.done && '✓'}</span>
                <span className="text">{item.text}</span>
              </button>
            ) : (
              <button className={`check${item.done ? ' bought' : ''}`} aria-pressed={selected.includes(item.id)} onClick={() => setSelected(selected.includes(item.id) ? selected.filter((id) => id !== item.id) : [...selected, item.id])}>
                <span className="text">{item.text}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {/* Checked before 2026-12-30, or by a phone with no connection after the run ended. */}
      {!shopping && bought.length > 0 && <button className="clear" onClick={() => onDone('Cleared.', groceries.remove(bought))}>Clear checked ({bought.length})</button>}
    </section>
  );
}
