import { messageOf } from './backend';
import { useState } from 'react';
import type { PlaceSearch } from '../functions/src/types';
import type { Backend } from './backend';
import { toDay, type Day, shortDay } from './dates';
import { inOrder, isShopping, itemsIn, listName, NEEDS, openIn, runTime, type Grocery, type GroceryList } from './grocery';
import { GroceryArchive } from './GroceryArchive';
import { GroceryCard } from './GroceryCard';
import { DeleteList, EditList, itemCount, ListChoice, NewList } from './GroceryForms';
import { RunSheet } from './RunSheet';
import type { Groceries } from './useGroceries';
import { useTemporary } from './useTemporary';

const UNDO_MS = 8000;

interface Props {
  backend: Backend;
  groceries: Groceries;
  now: Date;
  online: boolean;
  near: PlaceSearch['near'];
  /** Phones show one list at a time. Other screens show all, side by side. */
  wide: boolean;
  /** The list that a person opened, or null for "Items we need". */
  shown: string | null;
  onShow: (list: string | null) => void;
  onDay: (day: Day) => void;
  /** The calendar has a run more, or one at another time. */
  onCalendar: (people: string[], event: string) => void;
  onDeleted: (event: string) => void;
}

/** `null` = "Items we need". `moved` and `texts` = the items that go to a new list. */
type Open =
  | { kind: 'run'; list: GroceryList | null }
  | { kind: 'move'; list: GroceryList | null; chosen: Grocery[]; after: () => void }
  | { kind: 'edit' | 'delete'; list: GroceryList }
  | { kind: 'new'; moved: Grocery[]; texts: string[]; after?: () => void }
  | { kind: 'archive' };

export function GroceryLists({ backend, groceries, now, online, near, wide, shown, onShow, onDay, onCalendar, onDeleted }: Props) {
  const { items, lists, error } = groceries;
  const today = toDay(now);
  const [open, setOpen] = useState<Open | null>(null);
  const [undo, setUndo] = useTemporary<{ label: string; back: () => void } | null>(null, UNDO_MS);
  /** The list whose run is being saved. '' = "Items we need". */
  const [starting, setStarting] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const close = () => setOpen(null);
  const done = (label: string, back: () => void) => setUndo({ label, back });

  if (!items || !lists) return <section className="list" aria-label="Groceries" aria-busy="true">{error && <p className="banner" role="alert">{error}</p>}</section>;

  const failed = (e: unknown) => setProblem(messageOf(e));
  const start = async (list: GroceryList | null) => {
    setStarting(list?.id ?? '');
    setProblem('');
    try {
      const { listId, event, people, isNew, undo: back } = await groceries.start(list);
      onShow(listId);
      onCalendar(people, event);
      done('The run is on the calendar.', () => void back().then(() => (isNew ? onDeleted(event) : onCalendar(people, event)), failed));
    } catch (e) {
      failed(e);
    }
    setStarting(null);
  };
  const end = (list: GroceryList) => {
    const { back, undo: putBack } = groceries.end(list);
    done(back ? `${itemCount(back)} went back to ${NEEDS}.` : 'Run ended.', putBack);
    onShow(null);
  };
  const removeList = async (list: GroceryList, keepItems: boolean, event: string | null) => {
    const back = await groceries.removeList(list, keepItems, event);
    // The event cannot come back, so its list does not either.
    if (list.run) setUndo(null);
    else done(`Deleted ${listName(list, lists)}.`, back);
    onShow(null);
  };

  const order = inOrder(items, lists, now);
  const one = lists.find((l) => l.id === shown) ?? null;
  const card = (list: GroceryList | null) => (
    <GroceryCard
      key={list?.id ?? ''}
      list={list}
      now={now}
      groceries={{ ...groceries, items, lists }}
      online={online}
      isShown={wide && list !== null && list.id === shown}
      isStarting={starting === (list?.id ?? '')}
      onStart={() => void start(list)}
      onEnd={() => end(list!)}
      onPlan={() => setOpen({ kind: 'run', list })}
      onEdit={() => setOpen({ kind: 'edit', list: list! })}
      onDelete={() => (list!.run || itemsIn(list, items, lists).length ? setOpen({ kind: 'delete', list: list! }) : void removeList(list!, false, null))}
      onMove={(chosen, after) => setOpen({ kind: 'move', list, chosen, after })}
      onDay={onDay}
      onDone={done}
    />
  );
  const about = (l: GroceryList) =>
    isShopping(l, items, now) ? <small className="now">Shopping now</small> : <small>{itemCount(openIn(l, items, lists).length)}, {l.run ? `run ${runTime(l.run)}` : `ends ${shortDay(l.ends)}`}</small>;

  return (
    <section className="list groceries" aria-label="Groceries">
      <div className="row">
        {!wide && one && <button onClick={() => onShow(null)}>‹ All lists</button>}
        {(wide || !one) && <>
          <button onClick={() => setOpen({ kind: 'new', moved: [], texts: [] })}>+ New list</button>
          <button onClick={() => setOpen({ kind: 'archive' })}>Archived lists</button>
        </>}
      </div>
      {(problem || error) && <p className="banner" role="alert">{problem || error}</p>}
      {wide ? <div className="chore-groups">{order.map(card)}</div> : (
        <>
          {!one && order.map((l) => l && (
            <button key={l.id} className="list-line" onClick={() => onShow(l.id)}>
              <span className="clamp">{listName(l, lists)}</span>
              {about(l)}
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
            onCalendar(people, event.id);
          }}
        />
      )}
      {open?.kind === 'move' && (
        <ListChoice
          title={`Move ${itemCount(open.chosen.length)} to`}
          choices={order.filter((l) => l?.id !== open.list?.id)}
          lists={lists}
          onClose={close}
          onChoose={(to) => {
            const { there, undo: back } = groceries.move(open.chosen, to);
            done(`Moved to ${listName(to, lists)}.${there ? ` ${there} ${there === 1 ? 'was' : 'were'} there already.` : ''}`, back);
            open.after();
            close();
          }}
          onNew={() => setOpen({ kind: 'new', moved: open.chosen, texts: [], after: open.after })}
        />
      )}
      {open?.kind === 'new' && (
        <NewList today={today} items={items} lists={lists} moved={open.moved} texts={open.texts} onClose={close} onSave={(name, ends, texts, moved) => {
          const { id, undo: back } = groceries.create(name, ends, texts, moved);
          if (open.moved.length) done(`Moved to ${name}.`, back);
          open.after?.();
          close();
          onShow(id);
        }} />
      )}
      {open?.kind === 'edit' && (
        <EditList today={today} list={open.list} onClose={close} onSave={(name, ends) => {
          groceries.change(open.list.id, open.list.run ? { name } : { name, ends });
          close();
        }} />
      )}
      {open?.kind === 'delete' && (
        <DeleteList
          list={open.list}
          lists={lists}
          count={itemsIn(open.list, items, lists).length}
          online={online}
          readEvent={groceries.event}
          onClose={close}
          onDelete={async (keepItems, event) => {
            await removeList(open.list, keepItems, event?.id ?? null);
            close();
            if (event) onDeleted(event.id);
          }}
        />
      )}
      {open?.kind === 'archive' && (
        <GroceryArchive
          backend={backend}
          today={today}
          now={now}
          items={items}
          lists={lists}
          onClose={close}
          onCopy={(texts, list) => {
            const { count, undo: back } = groceries.copy(texts, list);
            const there = texts.length - count;
            done(`${count} copied to ${listName(list, lists)}.${there ? ` ${there} ${there === 1 ? 'was' : 'were'} there already.` : ''}`, back);
            close();
            onShow(list?.id ?? null);
          }}
          onNew={(texts) => setOpen({ kind: 'new', moved: [], texts })}
        />
      )}
      {undo && <div className="undo over" role="status">{undo.label} <button onClick={() => { undo.back(); setUndo(null); }}>Undo</button></div>}
    </section>
  );
}
