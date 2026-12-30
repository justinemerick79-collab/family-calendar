import { useEffect, useRef } from 'react';
import type { CalEvent } from '../functions/src/types';
import type { Backend } from './backend';
import type { Day } from './dates';
import { arrive, endOf, endOfList, followRun, hasEnded, isSame, newFor, oldDraft, openIn, runDays, runOf, startDraft, withCopies, type Grocery, type GroceryList, type RunTime } from './grocery';
import { newEventId, newItemId } from './lists';
import { useList } from './useList';

/** At the start the copy on the device comes first, and can be old. */
const SURE_MS = 30_000;
/** Events that were loaded longer ago can have an old day. */
const NEW_MS = 2 * 60_000;

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The grocery lists and their items. `isOpen` = a person looks at them, so nothing ends now.
 * A list that goes away needs no change of its open items: without a list, they are in "Items we need" again. Only a second one of the same item goes.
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
  /** What is true now. The screens wait until both are known. */
  const known = () => ({ items: latest.current.items ?? [], lists: latest.current.lists ?? [] });
  const event = (id: string) => backend.getEvent(id).catch((e: { code?: string }) => {
    if (e.code?.includes('not-found')) return null;
    throw e;
  });

  /** The list goes to the archive. Says how many items went back, and gives the Undo. */
  const end = (list: GroceryList) => {
    const { archive, removed, back } = endOfList(list, known().items, known().lists, Date.now());
    run(backend.saveGroceries({ archive: archive ? [archive] : [], removeLists: [list.id], removeItems: removed.map((i) => i.id) }));
    return { back, undo: () => run(backend.saveGroceries({ lists: [list], items: removed, removeArchive: archive ? [archive.id] : [] })) };
  };
  // Copies of events from before a change in this app have an old day.
  const changedAt = useRef(0);
  const follow = (time: RunTime) => {
    const list = latest.current.lists?.find((l) => l.run?.event === time.id);
    const moved = list && followRun(list, time);
    if (moved) change(list.id, moved);
  };

  const stored = all.items;
  const work = useRef({ end, follow, event });
  useEffect(() => void (work.current = { end, follow, event }));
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
          const found = await work.current.event(list.run.event).catch(() => undefined);
          if (found === undefined) continue;
          if (found && followRun(list, found)) {
            work.current.follow(found);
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

  /** After its event is saved. `list` = one that is there already, which goes with the run. `openedAt` = what came later is new. Gives back the ID of the list. */
  const plan = (time: RunTime, list: string | null, chosen: string[], openedAt: number): string => {
    const { items: now, lists: all } = known();
    const id = list ?? newItemId();
    run(backend.saveGroceries({
      // Somebody can have given it another name while the form was open.
      lists: [{ id, name: '', createdAt: Date.now(), ...all.find((l) => l.id === id), ends: runDays(time).ends, seenAt: openedAt, run: runOf(time) }],
      // An item that somebody removed or moved while the form was open stays as it is.
      moves: withCopies(openIn(null, now, all).filter((i) => chosen.includes(i.id)), now, all).map((i) => ({ id: i.id, list: id })),
    }));
    return id;
  };
  /** The same ID for a second try, so that a run that was saved with no answer is not there two times. */
  const tries = useRef(new Map<string, string>());

  return {
    items,
    lists,
    error: grocery.error || all.error,
    add: (text: string, list: string | null) => run(backend.addItem('grocery', { id: newItemId(), text, done: false, createdAt: Date.now(), list })),
    /** With the copies behind it, or it would show as open again. */
    tick: (item: Grocery) => withCopies([item], known().items, known().lists).forEach((i) => run(backend.changeItem('grocery', i.id, { done: !item.done }))),
    /** One write for each item: one that the other person just removed must not stop the others. Says how many were there already, and gives the Undo. */
    move(moved: Grocery[], list: GroceryList | null) {
      const { moves, gone } = arrive(moved, list, known().items, known().lists);
      moves.forEach((i) => run(backend.changeItem('grocery', i.id, { list: list?.id ?? null, done: false })));
      if (gone.length) run(backend.removeItems('grocery', gone.map((i) => i.id)));
      const undo = () => {
        moves.forEach((i) => run(backend.changeItem('grocery', i.id, { list: i.list ?? null, done: i.done })));
        if (gone.length) run(backend.saveGroceries({ items: gone }));
      };
      return { there: moved.length - moves.length, undo };
    },
    remove(chosen: Grocery[]) {
      const gone = withCopies(chosen, known().items, known().lists);
      run(backend.removeItems('grocery', gone.map((i) => i.id)));
      return () => run(backend.saveGroceries({ items: gone }));
    },
    /** New items from the archive. Gives back how many were not there yet, and the Undo. */
    copy(texts: string[], list: GroceryList | null) {
      const { items: now, lists: all } = known();
      const there = openIn(list, now, all);
      const added = texts.filter((text) => !there.some((i) => isSame(i.text, text))).map((text, n) => ({ id: newItemId(), text, done: false, createdAt: Date.now() + n, list: list?.id ?? null }));
      if (added.length) run(backend.saveGroceries({ items: added }));
      return { count: added.length, undo: () => run(backend.removeItems('grocery', added.map((i) => i.id))) };
    },
    /** A new list with its items, all or nothing. `moved` = items that are in another list now. */
    create(name: string, ends: Day, texts: string[], moved: Grocery[]) {
      const id = newItemId();
      const createdAt = Date.now();
      const { items: now, lists: all } = known();
      // Another person can have removed one in the meantime.
      const from = withCopies(moved.filter((m) => now.some((i) => i.id === m.id)), now, all);
      const added = texts.map((text, n) => ({ id: newItemId(), text, done: false, createdAt: createdAt + n, list: id }));
      run(backend.saveGroceries({ lists: [{ id, name, ends, createdAt, seenAt: createdAt, run: null }], items: added, moves: from.map((i) => ({ id: i.id, list: id })) }));
      return { id, undo: () => run(backend.saveGroceries({ items: from, removeLists: [id], removeItems: added.map((i) => i.id) })) };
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
    plan,
    /** The event of a run, or null if it is gone. */
    event,
    /** The run is on the calendar in this hour. Fails with nothing changed. Gives back the ID of the list, the event, and the Undo. */
    async start(list: GroceryList | null) {
      // A planned list keeps its message about new items.
      const openedAt = Date.now();
      const chosen = list ? [] : openIn(null, known().items, known().lists);
      const found = list?.run ? await event(list.run.event) : null;
      // To move one date of a run that repeats could move them all.
      const planned = found && found.repeat === 'none' && !found.seriesId ? found : null;
      const key = list?.id ?? '';
      const id = planned?.id ?? tries.current.get(key) ?? newEventId();
      if (!planned) tries.current.set(key, id);
      const draft = startDraft(list, planned, new Date(), timeZone());
      await backend.saveEvent({ id, isNew: !planned, draft });
      tries.current.delete(key);
      changedAt.current = Date.now();
      const listId = plan({ id, ...draft }, key || null, chosen.map((i) => i.id), list?.run ? list.seenAt : openedAt);
      const undo = async () => {
        if (planned) await backend.saveEvent({ id, isNew: false, draft: oldDraft(planned, timeZone()) });
        else await backend.deleteEvent(id);
        changedAt.current = Date.now();
        if (list) change(list.id, { run: list.run, ends: list.ends, seenAt: list.seenAt });
        else run(backend.saveGroceries({ removeLists: [listId] }));
      };
      return { listId, event: id, isNew: !planned, people: draft.people ?? [], undo };
    },
    /** `event` = also delete this one, and first: if that fails, nothing changes. Gives back the Undo of the list. */
    async removeList(list: GroceryList, keepItems: boolean, eventId: string | null) {
      if (eventId) await backend.deleteEvent(eventId).catch((e: { code?: string }) => {
        if (!e.code?.includes('not-found')) throw e;
      });
      const { items: now, lists: all } = known();
      const gone = keepItems ? endOfList(list, now, all, Date.now()).removed : now.filter((i) => i.list === list.id);
      run(backend.saveGroceries({ removeLists: [list.id], removeItems: gone.map((i) => i.id) }));
      return () => run(backend.saveGroceries({ lists: [list], items: gone }));
    },
    /** Answers the message about new items. What comes after them is new again. */
    answerNew(list: GroceryList, isAdded: boolean) {
      const fresh = newFor(list, items!, lists!);
      const seenAt = Math.max(...fresh.map((i) => i.createdAt));
      run(backend.saveGroceries({ lists: [{ ...list, seenAt }], moves: isAdded ? withCopies(fresh, items!, lists!).map((i) => ({ id: i.id, list: list.id })) : [] }));
    },
    /** For the window of an event. */
    ofRun: (event: string) => lists?.find((l) => l.run?.event === event),
    /** Only after a person deleted the event. With an item that is crossed off, the family was in the store. */
    runDeleted(deleted: string) {
      const list = latest.current.lists?.find((l) => l.run?.event === deleted);
      if (!list || !latest.current.items) return;
      if (latest.current.items.some((i) => i.list === list.id && i.done)) end(list);
      else if (list.name) change(list.id, { run: null, ends: endOf(today) });
      else run(backend.saveGroceries({ removeLists: [list.id], removeItems: endOfList(list, known().items, known().lists, Date.now()).removed.map((i) => i.id) }));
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
