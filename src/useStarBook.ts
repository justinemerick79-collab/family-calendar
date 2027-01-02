import { childrenOf } from './lists';
import { useContext, useEffect, useMemo } from 'react';
import type { Backend } from './backend';
import { choreWeek } from './chores';
import { addDays, type Day } from './dates';
import { PeopleContext } from './People';
import { isMissing, totalsFor, weeksToClose, type BookEntry } from './stars';
import { useChoreLog } from './useChoreLog';
import { useList } from './useList';
import { useStars } from './useStars';

/** The star settings and the book, and the work that keeps the book right: any device with a connection closes a finished week.
 * The totals have fixed IDs, so two devices write the same document. */
export function useStarBook(backend: Backend, today: Day) {
  const people = useContext(PeopleContext);
  const settings = useStars(backend);
  const book = useList(backend, 'starBook').items;
  const { records } = useChoreLog(backend, today);
  const children = useMemo(() => childrenOf(people).map((p) => p.id), [people]);
  const week = choreWeek(today);
  const lastWeek = addDays(week, -7);
  const start = settings?.start;
  // With no connection the log can be old, and an old total must not be sent later.
  const can = navigator.onLine && children.length > 0;

  // The balance starts at zero, in the week in which the first device opens this.
  const noStart = settings !== undefined && !start;
  useEffect(() => {
    if (noStart) void backend.saveStars({ start: week }).catch(() => {});
  }, [backend, noStart, week]);

  // Last week is loaded, so its totals follow each correction until the next Monday.
  const write = (entries: BookEntry[]) => entries.forEach((entry) => void backend.addItem('starBook', entry).catch(() => {}));
  const totals = can && start && start <= lastWeek && book && records ? totalsFor(records, book, children, lastWeek) : [];
  const totalsKey = totals.map((e) => e.kind === 'week' && `${e.id}:${e.stars}`).join();
  useEffect(() => {
    write(totals);
    // The key says what to write: the entries are new objects at each render.
  }, [backend, totalsKey]);

  // An older week that no device closed is read one time. A total that is there stays as it is.
  const missing = can && book ? weeksToClose(start ?? null, today).filter((w) => w < lastWeek && isMissing(book, children, w)) : [];
  const missingKey = missing.join();
  useEffect(() => {
    missing.forEach((w) => void backend.listChoreLog(w, addDays(w, 7))
      .then((old) => write(totalsFor(old, book!, children, w).filter((e) => !book!.some((has) => has.id === e.id)))).catch(() => {}));
  }, [backend, missingKey]);

  return { settings, book, children };
}
