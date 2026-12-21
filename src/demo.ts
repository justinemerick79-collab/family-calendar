import type { CalEvent, EventDraft } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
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
put('practice', 'Soccer practice', addDays(week, -26), '16:30', '18:00', { colorId: '9', repeat: 'weekly', location: 'Field 3' });
put('trash', 'Trash and recycling out', addDays(week, -24), '19:00', '19:15', { colorId: '10', repeat: 'custom' });
put('dentist', 'Dentist', today, '09:30', '10:15', { colorId: '11', location: '120 Main St', notes: 'Bring the insurance card.' });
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
  const { colorId, repeat, ...rest } = draft;
  return { id, ...rest, ...(old?.seriesId && { seriesId: old.seriesId }), ...(colorId && { colorId }), repeat: repeat ?? old?.repeat ?? 'none' };
};
const wait = () => new Promise((resolve) => setTimeout(resolve, 150));
const failIfAsked = () => {
  if (new URLSearchParams(location.search).has('fail')) throw new Error('Google Calendar did not answer. Try again.');
};
let categories = DEFAULT_CATEGORIES;
let notify: ((c: typeof categories) => void) | undefined;

export const demo: Backend = {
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
