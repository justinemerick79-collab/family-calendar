import { useEffect, useRef } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import type { Day } from './dates';
import { endOf, followRun, hasEnded, itemsIn, newFor, openIn, runDays, type Grocery, type GroceryList, type RunTime } from './grocery';
import { newItemId } from './lists';
import { useList } from './useList';

/** At the start the copy on the device comes first, and can be old. */
const SURE_MS = 30_000;
/** Events that were loaded longer ago can have an old day. */
const NEW_MS = 2 * 60_000;

/**
 * The grocery lists and their items. `isOpen` = a person looks at them, so nothing ends now.
 * A list that goes away needs no change of its open items: without a list, they are in "Items we need" again.
 */
export function useGroceries(backend: Backend, today: Day, online: boolean, isOpen: boolean) {
  const grocery = useList(backend, 'grocery');
  const all = useList(backend, 'groceryLists');
  const { run } = grocery;
  const items = grocery.items;
  const lists = all.items && [...all.items].sort((a, b) => a.createdAt - b.createdAt);
  // What is true now, also for work that waited for an answer.
  const latest = useRef({ items, lists });
  useEffect(() => void (latest.current = { items, lists }));

  const change = (id: string, fields: Partial<Omit<GroceryList, 'id'>>) => run(backend.changeItem('groceryLists', id, fields));
  /** Gives back the Undo. */
  const end = (list: GroceryList) => {
    const bought = itemsIn(list, latest.current.items!, latest.current.lists!).filter((i) => i.done);
    run(backend.saveGroceries({ removeLists: [list.id], removeItems: bought.map((i) => i.id) }));
    return () => run(backend.saveGroceries({ lists: [list], items: bought }));
  };
  // Copies of events from before a change in this app have an old day.
  const changedAt = useRef(0);
  const follow = (event: RunTime) => {
    const list = latest.current.lists?.find((l) => l.run?.event === event.id);
    const moved = list && followRun(list, event);
    if (moved) change(list.id, moved);
  };

  const stored = all.items;
  const work = useRef({ end, follow });
  useEffect(() => void (work.current = { end, follow }));
  useEffect(() => {
    if (!online || isOpen || !stored?.some((l) => hasEnded(l, today))) return;
    let isHere = true;
    let id = 0;
    const endAll = async () => {
      for (const { id: of } of stored) {
        const ended = () => latest.current.lists?.find((l) => l.id === of && hasEnded(l, today));
        const list = ended();
        if (!list) continue;
        if (list.run) {
          // A run that moved in Google Calendar takes its list along. One that is gone has no answer, or its old day.
          const event = await backend.getEvent(list.run.event).catch((e: { code?: string }) => (e.code?.includes('not-found') ? null : undefined));
          if (event === undefined) continue;
          if (event && followRun(list, event)) {
            work.current.follow(event);
            continue;
          }
        }
        const still = isHere && latest.current.items && ended();
        if (still) work.current.end(still);
      }
    };
    const wait = () => {
      const from = Date.now();
      // A phone that slept has an old copy again, so it waits again.
      id = window.setTimeout(() => (Date.now() - from > 2 * SURE_MS ? wait() : void endAll()), SURE_MS);
    };
    wait();
    return () => {
      isHere = false;
      clearTimeout(id);
    };
  }, [backend, stored, today, online, isOpen]);

  return {
    items,
    lists,
    error: grocery.error || all.error,
    add: (text: string, list: string | null) => run(backend.addItem('grocery', { id: newItemId(), text, done: false, createdAt: Date.now(), list })),
    tick: (item: Grocery) => run(backend.changeItem('grocery', item.id, { done: !item.done })),
    /** One write for each item: one that the other person just removed must not stop the others. Gives back the Undo. */
    move(moved: Grocery[], list: string | null) {
      moved.forEach((i) => run(backend.changeItem('grocery', i.id, { list })));
      return () => moved.forEach((i) => run(backend.changeItem('grocery', i.id, { list: i.list ?? null })));
    },
    remove(gone: Grocery[]) {
      run(backend.removeItems('grocery', gone.map((i) => i.id)));
      return () => run(backend.saveGroceries({ items: gone }));
    },
    create(name: string, ends: Day): string {
      const id = newItemId();
      run(backend.addItem('groceryLists', { id, name, ends, createdAt: Date.now(), seenAt: Date.now(), run: null }));
      return id;
    },
    change,
    end,
    follow,
    /** After a person changed the time of an event here. */
    changed(event: RunTime) {
      changedAt.current = Date.now();
      follow(event);
    },
    isOld: (loadedAt: number) => loadedAt < changedAt.current || Date.now() - loadedAt > NEW_MS,
    /** After its event is saved. `list` = the ID of one that is there already, which goes with the run. `openedAt` = what came later is new. Gives back the ID of the list. */
    plan(event: RunTime, list: string | null, chosen: string[], openedAt: number): string {
      const { day, ends } = runDays(event);
      const id = list ?? newItemId();
      // Somebody can have given it another name while the form was open.
      const known = latest.current.lists!.find((l) => l.id === id);
      run(backend.saveGroceries({
        lists: [{ id, name: '', createdAt: Date.now(), ...known, ends, seenAt: openedAt, run: { event: event.id, day } }],
        // An item that somebody removed or moved while the form was open stays as it is.
        moves: openIn(null, latest.current.items!, latest.current.lists!).filter((i) => chosen.includes(i.id)).map((i) => ({ id: i.id, list: id })),
      }));
      return id;
    },
    /** Answers the message about new items. What comes after them is new again. */
    answerNew(list: GroceryList, isAdded: boolean) {
      const fresh = newFor(list, items!, lists!);
      const seenAt = Math.max(...fresh.map((i) => i.createdAt));
      run(backend.saveGroceries({ lists: [{ ...list, seenAt }], moves: isAdded ? fresh.map((i) => ({ id: i.id, list: list.id })) : [] }));
    },
    /** For the window of an event. */
    ofRun: (event: string) => lists?.find((l) => l.run?.event === event),
    /** Only after a person deleted the event. */
    runDeleted(event: string) {
      const list = latest.current.lists?.find((l) => l.run?.event === event);
      if (!list || !latest.current.items) return;
      if (list.name) change(list.id, { run: null, ends: endOf(today) });
      else end(list);
    },
  };
}
export type Groceries = ReturnType<typeof useGroceries>;

/** A run that moved in Google Calendar takes its list along. Only new events count: with old ones, two devices would change it back and forth. */
export function useFollowRuns({ lists, follow, isOld }: Groceries, events: CalEvent[] | undefined, loadedAt: number | undefined) {
  const latest = useRef({ follow, isOld });
  useEffect(() => void (latest.current = { follow, isOld }));
  const hasRuns = lists?.some((l) => l.run);
  useEffect(() => {
    if (!hasRuns || !events || latest.current.isOld(loadedAt ?? 0)) return;
    events.forEach((event) => latest.current.follow(event));
  }, [events, loadedAt, hasRuns]);
}
