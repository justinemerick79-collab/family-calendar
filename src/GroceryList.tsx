import { useEffect, useRef, useState } from 'react';
import type { PlaceSearch } from '../functions/src/types';
import type { Backend } from './backend';
import type { Day } from './dates';
import { alsoIn, endOf, itemsIn, listName, NEEDS, newFor, newText, openIn, runName, shortDay, type Grocery, type GroceryList } from './grocery';
import { useUnsaved } from './left';
import { DateField } from './Pickers';
import { ItemChoice, RunSheet } from './RunSheet';
import { Sheet } from './Sheet';
import type { Groceries } from './useGroceries';
import { useTemporary } from './useTemporary';

const UNDO_MS = 5000;
const ALSO_MS = 8000;

interface Props {
  backend: Backend;
  groceries: Groceries;
  today: Day;
  online: boolean;
  near: PlaceSearch['near'];
  /** Phones show one list at a time. Other screens show all, side by side. */
  wide: boolean;
  /** The list that a person opened, or null for "Items we need". */
  shown: string | null;
  onShow: (list: string | null) => void;
  onDay: (day: Day) => void;
  /** A run is on the calendar now. */
  onPlanned: (people: string[]) => void;
}

/** `null` = "Items we need". `moved` = the items that go to a new list. */
type Open = { kind: 'run' | 'move'; list: GroceryList | null } | { kind: 'edit'; list: GroceryList } | { kind: 'new'; moved: Grocery[] };

export function GroceryLists({ backend, groceries, today, online, near, wide, shown, onShow, onDay, onPlanned }: Props) {
  const { items, lists, error } = groceries;
  const [open, setOpen] = useState<Open | null>(null);
  const [undo, setUndo] = useTemporary<{ label: string; back: () => void } | null>(null, UNDO_MS);
  const close = () => setOpen(null);
  const done = (label: string, back: () => void) => setUndo({ label, back });

  if (!items || !lists) return <section className="list" aria-label="Groceries" aria-busy="true">{error && <p className="banner" role="alert">{error}</p>}</section>;

  const one = lists.find((l) => l.id === shown) ?? null;
  const card = (list: GroceryList | null) => (
    <ListCard
      key={list?.id ?? ''}
      list={list}
      groceries={{ ...groceries, items, lists }}
      online={online}
      isShown={wide && list !== null && list.id === shown}
      onOpen={setOpen}
      onDay={onDay}
      onDone={done}
    />
  );

  return (
    <section className="list" aria-label="Groceries">
      <div className="row">
        {!wide && one && <button onClick={() => onShow(null)}>‹ All lists</button>}
        {(wide || !one) && <button onClick={() => setOpen({ kind: 'new', moved: [] })}>+ New list</button>}
      </div>
      {error && <p className="banner" role="alert">{error}</p>}
      {wide ? <div className="chore-groups">{[null, ...lists].map(card)}</div> : (
        <>
          {!one && lists.map((l) => (
            <button key={l.id} className="list-line" onClick={() => onShow(l.id)}>
              <span className="clamp">{listName(l)}</span>
              <small>{openIn(l, items, lists).length} left{!l.run && `, ends ${shortDay(l.ends)}`}</small>
            </button>
          ))}
          {card(one)}
        </>
      )}
      {open?.kind === 'run' && (
        <RunSheet
          backend={backend}
          online={online}
          near={near}
          today={today}
          list={open.list}
          items={openIn(open.list, items, lists)}
          onClose={close}
          onSaved={(event, chosen, people, openedAt) => {
            const id = groceries.plan(event, open.list?.id ?? null, chosen, openedAt);
            close();
            onShow(id);
            onPlanned(people);
          }}
        />
      )}
      {open?.kind === 'move' && (
        <MoveSheet
          list={open.list}
          items={openIn(open.list, items, lists)}
          others={[null, ...lists].filter((l) => l?.id !== open.list?.id)}
          onClose={close}
          onMove={(moved, to) => {
            done(`Moved to ${listName(to)}.`, groceries.move(moved, to?.id ?? null));
            close();
          }}
          onNew={(moved) => setOpen({ kind: 'new', moved })}
          onRemove={(gone) => {
            done('Removed.', groceries.remove(gone));
            close();
          }}
        />
      )}
      {open?.kind === 'new' && (
        <ListSheet today={today} list={null} onClose={close} onSave={(name, ends) => {
          const id = groceries.create(name, ends);
          if (open.moved.length) done(`Moved to ${name}.`, groceries.move(open.moved, id));
          close();
          onShow(id);
        }} />
      )}
      {open?.kind === 'edit' && (
        <ListSheet today={today} list={open.list} onClose={close} onSave={(name, ends) => {
          groceries.change(open.list.id, open.list.run ? { name } : { name, ends });
          close();
        }} onRemove={open.list.run ? undefined : () => {
          done('List removed.', groceries.end(open.list));
          close();
          onShow(null);
        }} />
      )}
      {undo && <div className="undo over" role="status">{undo.label} <button onClick={() => { undo.back(); setUndo(null); }}>Undo</button></div>}
    </section>
  );
}

function ListCard({ list, groceries, online, isShown, onOpen, onDay, onDone }: {
  list: GroceryList | null; groceries: Groceries & { items: Grocery[]; lists: GroceryList[] }; online: boolean; isShown: boolean;
  onOpen: (open: Open) => void; onDay: (day: Day) => void; onDone: (label: string, back: () => void) => void;
}) {
  const { items, lists } = groceries;
  const [text, setText] = useState('');
  const [also, setAlso] = useTemporary('', ALSO_MS);
  const field = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isShown) card.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isShown]);

  const name = listName(list);
  const mine = itemsIn(list, items, lists);
  const open = mine.filter((i) => !i.done);
  const bought = mine.filter((i) => i.done);
  const fresh = list ? newFor(list, items, lists) : [];

  return (
    <section className="chore-group grocery-list" aria-label={name} ref={card}>
      <h3>{list ? <button onClick={() => onOpen({ kind: 'edit', list })} aria-label={`${name}, edit`}><span className="clamp">{name}</span></button> : name}{mine.length > 0 && <small>{open.length} left</small>}</h3>
      {list && (list.name || !list.run) && <p className="quiet">{list.run ? `Run on ${shortDay(list.run.day)}` : `Ends ${shortDay(list.ends)}`}</p>}
      <div className="row">
        {list?.run ? <>
          <button onClick={() => onDay(list.run!.day)}>Show day</button>
          <button className="primary" onClick={() => onDone('Run finished.', groceries.end(list))}>Finish run</button>
        </> : <button className={list ? '' : 'primary'} disabled={!online} onClick={() => onOpen({ kind: 'run', list })}>{online ? 'Plan a run' : 'Offline'}</button>}
        {open.length > 0 && <button onClick={() => onOpen({ kind: 'move', list })}>Move or remove</button>}
      </div>
      {list && fresh.length > 0 && (
        <div className="fresh" role="status">
          <p>{newText(fresh)}</p>
          <div className="row">
            <button onClick={() => groceries.answerNew(list, true)}>Add</button>
            <button onClick={() => groceries.answerNew(list, false)}>Not this time</button>
          </div>
        </div>
      )}
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          const item = text.trim();
          if (item) {
            const other = alsoIn(item, list, items, lists);
            setAlso(other === undefined ? '' : `${item} is also on ${other?.run && !other.name ? shortDay(other.run.day) : listName(other)}`);
            groceries.add(item, list?.id ?? null);
          }
          setText('');
          // Ready for the next item.
          field.current?.focus();
        }}
      >
        <input ref={field} aria-label={list ? `Add an item to ${name}` : 'Add an item'} placeholder="Add an item" maxLength={200} enterKeyHint="done" value={text} onChange={(e) => setText(e.target.value)} />
        <button className={list ? '' : 'primary'}>Add</button>
      </form>
      {also && <p className="quiet" role="status">{also}</p>}
      <ul>
        {mine.map((item) => (
          <li key={item.id}>
            <button className="check" role="checkbox" aria-checked={item.done} onClick={() => groceries.tick(item)}>
              <span className="box" aria-hidden="true">{item.done && '✓'}</span>
              <span className="text">{item.text}</span>
            </button>
          </li>
        ))}
      </ul>
      {mine.length === 0 && <p className="quiet">Nothing needed.</p>}
      {bought.length > 0 && <button onClick={() => onDone('Cleared.', groceries.remove(bought))}>Clear checked ({bought.length})</button>}
    </section>
  );
}

function MoveSheet({ list, items, others, onClose, onMove, onNew, onRemove }: {
  list: GroceryList | null; items: Grocery[]; others: (GroceryList | null)[]; onClose: () => void;
  onMove: (moved: Grocery[], to: GroceryList | null) => void; onNew: (moved: Grocery[]) => void; onRemove: (gone: Grocery[]) => void;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  // Another person can tick or remove one in the meantime.
  const picked = items.filter((i) => chosen.includes(i.id));
  const none = picked.length === 0;
  return (
    <Sheet title="Move or remove" onClose={onClose}>
      <p className="quiet"><span className="clamp">From {listName(list)}</span></p>
      <div className="field" role="group" aria-label="Move to">Move to
        <div className="options">
          {others.map((l) => <button key={l?.id ?? ''} disabled={none} onClick={() => onMove(picked, l)}><span className="clamp">{listName(l)}</span></button>)}
          <button disabled={none} onClick={() => onNew(picked)}>New list</button>
        </div>
      </div>
      <div className="row"><button className="lose" disabled={none} onClick={() => onRemove(picked)}>Remove</button></div>
      <ItemChoice items={items} chosen={chosen} onChange={setChosen} />
    </Sheet>
  );
}

/** A new list, or the name and the end date of one. The end date of a run comes from its event. */
function ListSheet({ today, list, onClose, onSave, onRemove }: { today: Day; list: GroceryList | null; onClose: () => void; onSave: (name: string, ends: Day) => void; onRemove?: () => void }) {
  const [name, setName] = useState(list?.name ?? '');
  const [ends, setEnds] = useState(list?.ends ?? endOf(today));
  const [error, setError] = useState('');
  useUnsaved([name, ends]);
  const save = () => {
    if (!name.trim() && !list?.run) setError('Type a name.');
    else if (!list?.run && ends < today) setError('The end date is in the past.');
    else onSave(name.trim(), ends);
  };
  return (
    <Sheet title={list ? 'Edit list' : 'New list'} onClose={onClose} action={<button className="primary" onClick={save}>Save</button>}>
      {error && <p className="banner" role="alert">{error}</p>}
      <label className="field">List name
        <input value={name} maxLength={200} enterKeyHint="done" placeholder={list?.run ? runName(list.run.day) : ''} onChange={(e) => setName(e.target.value)} />
      </label>
      {!list?.run && (
        <div className="field" role="group" aria-label="Ends">Ends
          <div className="when-row"><DateField label="Ends" value={ends} onChange={setEnds} /></div>
          <p>Then its open items go back to {NEEDS}.</p>
        </div>
      )}
      {onRemove && <div className="row"><button className="lose" onClick={onRemove}>Remove list</button></div>}
    </Sheet>
  );
}
