import type { CalEvent, EventDraft } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
import { choreWeek, EVERY_DAY, type ChoreRecord } from './chores';
import type { Dinner } from './dinners';
import type { ListName, Lists } from './lists';
import { addDays, startOfWeek, toDate, toDay, type Day } from './dates';

/** Made-up events in memory, for checking screens without signing in: `npm run dev`, then open /?demo. */
const store = new Map<string, CalEvent>();
const removed = new Set<string>();
const iso = (day: Day, time: string) => toDate(day, time).toISOString();

function put(id: string, title: string, day: Day, from: string | null, to: string, more: Partial<CalEvent> = {}) {
  store.set(id, {
    id, title, allDay: !from, start: from ? iso(day, from) : day, end: from ? iso(day, to) : to,
    location: '', notes: '', repeat: 'none', ...more,
  });
}

const today = toDay(new Date());
const week = startOfWeek(today);
put('practice', 'Soccer practice', addDays(week, -26), '16:30', '18:00', { colorId: '9', repeat: 'weekly', location: 'Field 3', people: ['alex'] });
put('trash', 'Trash and recycling out', addDays(week, -24), '19:00', '19:15', { colorId: '10', repeat: 'custom' });
put('dentist', 'Dentist', today, '09:30', '10:15', { colorId: '11', location: '120 Main St', notes: 'Bring the insurance card.', people: ['alex', 'sam'] });
put('lunch', 'Lunch with Sam', today, '12:00', '13:00', { colorId: '3' });
put('report', 'Quarterly report due to the whole team', today, '15:00', '15:30', { colorId: '6' });
put('call', 'Call the plumber', today, '16:00', '16:15');
put('movie', 'Movie night', today, '19:30', '21:30', { colorId: '3' });
put('pickup', 'Pick up cake', today, '17:30', '18:00', { colorId: '10' });
put('trip', 'Grandma visits', addDays(week, 4), null, addDays(week, 8), { colorId: '3' });

function occurrences(event: CalEvent, from: number, to: number): CalEvent[] {
  if (event.repeat === 'none') return [event];
  const result: CalEvent[] = [];
  const at = (value: string) => (event.allDay ? toDate(value) : new Date(value));
  for (let n = 0; n < 1000; n++) {
    const shift = (value: string) => {
      const d = at(value);
      if (event.repeat === 'yearly') d.setFullYear(d.getFullYear() + n);
      else if (event.repeat === 'monthly') d.setMonth(d.getMonth() + n);
      else d.setDate(d.getDate() + n * (event.repeat === 'daily' ? 1 : 7));
      return event.allDay ? toDay(d) : d.toISOString();
    };
    const start = shift(event.start);
    if (at(start).getTime() > to) break;
    if (at(start).getTime() < from - 40 * 86_400_000) continue;
    result.push({ ...event, id: `${event.id}_${n}`, seriesId: event.id, start, end: shift(event.end), repeat: 'none' });
  }
  return result;
}

const toEvent = (id: string, draft: EventDraft, old?: CalEvent): CalEvent => {
  const { colorId, repeat, people = old?.people ?? [], ...rest } = draft;
  return { id, ...rest, people, ...(old?.seriesId && { seriesId: old.seriesId }), ...(colorId && { colorId }), repeat: repeat ?? old?.repeat ?? 'none' };
};
const wait = () => new Promise((resolve) => setTimeout(resolve, 150));
const failIfAsked = () => {
  if (new URLSearchParams(location.search).has('fail')) throw new Error('Google Calendar did not answer. Try again.');
};
let categories = DEFAULT_CATEGORIES;
let notify: ((c: typeof categories) => void) | undefined;

const lists: { [N in ListName]: Lists[N][] } = {
  grocery: ['Milk', 'Eggs', 'Bananas', 'Sandwich bread'].map((text, i) => ({ id: `g${i}`, text, done: i === 1, createdAt: i })),
  chores: [
    { id: 'c1', text: 'Feed the cat', people: ['alex'], when: 'days', days: EVERY_DAY, part: 'morning', from: week, createdAt: 1 },
    // Made before chores had people and days.
    { id: 'c2', text: 'Water the plants', who: '', repeat: 'weekly', doneOn: null, createdAt: 2 },
    { id: 'c3', text: 'Fix the gate latch', people: ['sam'], when: 'once', date: null, createdAt: 3 },
    { id: 'c4', text: 'Set the table', people: ['alex', 'sam'], when: 'days', days: EVERY_DAY, part: 'evening', from: week, createdAt: 4 },
    { id: 'c5', text: 'Return the library books', people: ['alex'], when: 'once', date: addDays(today, -1), stars: 2, createdAt: 5 },
  ],
  goals: [{ id: `alex_${choreWeek(today)}`, personId: 'alex', from: choreWeek(today), stars: 5, reward: 'Pick the movie', paused: false }],
  people: [
    { id: 'sam', name: 'Sam', kind: 'adult', color: 5, removed: false, createdAt: 1 },
    { id: 'alex', name: 'Alex', kind: 'child', color: 3, removed: false, createdAt: 2 },
  ],
  meals: [
    { id: 'm1', name: 'Tacos', link: 'https://example.com/tacos', removed: false, createdAt: 1 },
    { id: 'm2', name: 'Pizza', link: '', removed: false, createdAt: 2 },
    { id: 'm3', name: 'Chicken and rice', link: '', removed: false, createdAt: 3 },
  ],
  notes: [{ id: 'n1', text: 'Wifi for guests is on the fridge.\nSpare key: ask next door.', updatedAt: 1 }],
};
const watchers = new Map<ListName, (items: never[]) => void>();
const announce = (name: ListName) => watchers.get(name)?.([...lists[name]] as never[]);

const earlier = (id: string, choreId: string, day: Day, text: string, state: ChoreRecord['state'] = 'done'): ChoreRecord =>
  ({ id, choreId, person: 'alex', by: ['alex'], due: day, doneOn: day, state, stars: 1, text, at: toDate(day).getTime() });
let log = [-2, -1].map((n) => addDays(today, n)).map((day) => earlier(`c1_alex_${day}`, 'c1', day, 'Feed the cat'));
log.push(earlier('bonus1', '', addDays(today, -1), 'Helped a friend', 'bonus'));
const dinnerOn = (n: number, mealId: string, name: string): Dinner => ({ id: addDays(today, n), day: addDays(today, n), mealId, name });
let dinners = [dinnerOn(-1, 'm3', 'Chicken and rice'), dinnerOn(0, 'm1', 'Tacos'), dinnerOn(2, 'm2', 'Pizza'), dinnerOn(3, '', 'Leftovers')];
let notifyDinners: ((dinners: Dinner[]) => void) | undefined;
let notifyLog: ((records: ChoreRecord[]) => void) | undefined;
function finish(id: string, change: (finishedBy: Record<string, Day>) => void) {
  lists.chores = lists.chores.map((c) => {
    if (c.id !== id) return c;
    const finishedBy = { ...c.finishedBy };
    change(finishedBy);
    return { ...c, finishedBy };
  });
  announce('chores');
}

export const demo: Backend = {
  watchChoreLog(_since, onChange) {
    notifyLog = onChange;
    onChange(log);
    return () => (notifyLog = undefined);
  },
  async saveRecord(record, once) {
    log = [...log.filter((r) => r.id !== record.id), record];
    notifyLog?.(log);
    if (once) finish(record.choreId, (by) => (by[record.person] = record.doneOn));
  },
  async removeRecord({ id, person, choreId }, once) {
    log = log.filter((r) => r.id !== id);
    notifyLog?.(log);
    if (once) finish(choreId, (by) => delete by[person]);
  },
  watchList(name, onChange) {
    watchers.set(name, onChange as (items: never[]) => void);
    announce(name);
    return () => watchers.delete(name);
  },
  async addItem(name, item) {
    // As in Firestore, the same ID writes over the old one.
    (lists as Record<ListName, { id: string }[]>)[name] = [...lists[name].filter((i) => i.id !== item.id), item];
    announce(name);
  },
  async changeItem(name, id, change) {
    (lists as Record<ListName, { id: string }[]>)[name] = lists[name].map((i) => (i.id === id ? { ...i, ...change } : i));
    announce(name);
  },
  async removeItems(name, ids) {
    (lists as Record<ListName, { id: string }[]>)[name] = lists[name].filter((i) => !ids.includes(i.id));
    announce(name);
  },
  watchDinners(_since, onChange) {
    notifyDinners = onChange;
    onChange(dinners);
    return () => (notifyDinners = undefined);
  },
  async saveDinners(save, remove) {
    const changed = [...save.map((d) => d.id), ...remove];
    dinners = [...dinners.filter((d) => !changed.includes(d.id)), ...save];
    notifyDinners?.(dinners);
  },
  async listEvents(from, to) {
    await wait();
    const [a, b] = [Date.parse(from), Date.parse(to)];
    return [...store.values()]
      .flatMap((e) => (e.seriesId ? [e] : occurrences(e, a, b).filter((o) => o.id === e.id || !store.has(o.id))))
      .filter((e) => !removed.has(e.id));
  },
  async getEvent(id) {
    await wait();
    return store.get(id)!;
  },
  async saveEvent({ id, draft }) {
    await wait();
    failIfAsked();
    const seriesId = store.has(id) ? undefined : id.split('_')[0];
    const old = store.get(id) ?? (seriesId && store.has(seriesId) ? { ...store.get(seriesId)!, seriesId, repeat: 'none' as const } : undefined);
    store.set(id, toEvent(id, draft, old));
  },
  async deleteEvent(id) {
    await wait();
    failIfAsked();
    removed.add(id);
    store.delete(id);
  },
  watchCategories(onChange) {
    notify = onChange;
    onChange(categories);
    return () => (notify = undefined);
  },
  async saveCategories(next) {
    categories = next;
    notify?.(next);
  },
  signOut: () => location.assign('/'),
};
