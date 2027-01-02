import { signOut } from 'firebase/auth';
import { collection, deleteDoc, deleteField, doc, getDocs, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { READING_MS, type CalEvent, type Holiday, type IdeasAnswer, type IdeasRequest, type LinkedAnswer, type Place, type PlaceSearch, type ReadRequest, type SaveRequest, type SchoolDate } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
import type { ChoreRecord } from './chores';
import type { Dinner } from './dinners';
import { toDay, timeZone } from './dates';
import { clearSavedComing } from './useComing';
import { clearSavedLinked } from './useLinked';
import { clearSavedSchools } from './useSchools';
import { clearSavedEvents } from './savedEvents';
import { auth, db, functions } from './firebase';
import type { ListName, Lists } from './lists';
import { clearSavedWeather, readTown, readTowns } from './forecast';
import { readNight } from './night';
import { readStars } from './stars';

/** One function has all calls, so it is always in use and never has to start first. `own` = a function of its own. */
const call = <In, Out>(name: string, timeout = 20_000, own = false) => {
  const run = httpsCallable<unknown, Out>(functions, own ? name : 'family', { timeout });
  return async (input: In) => (await run(own ? input : { name, input })).data;
};
const list = call<{ from: string; to: string }, { events: CalEvent[] }>('listEvents');
const coming = call<null, { events: CalEvent[] }>('listComingUp');
const holidays = call<null, { holidays: Holiday[] }>('listHolidays');
const school = call<{ id: string; isNew: boolean; today: string }, { dates: SchoolDate[] }>('listSchoolDays', 60_000);
const linked = call<{ id: string; isNew: boolean; timeZone: string }, LinkedAnswer>('listLinkedEvents', 60_000);
const get = call<{ id: string }, { event: CalEvent }>('getEvent');
const save = call<SaveRequest, unknown>('saveEvent');
const remove = call<{ id: string }, unknown>('deleteEvent');
const read = call<ReadRequest | IdeasRequest, unknown>('readRecipe', READING_MS, true);
/** Refused by the function: its message says why. Any other failure has only a technical word. */
const readerError = (error: unknown) =>
  (/internal|unavailable|deadline|not-found/.test((error as { code?: string }).code ?? '') ? new Error('The recipe reader is not available now. Try again later.') : error);
const places = call<PlaceSearch, { places: Place[] }>('findPlaces', 12_000);
const address = call<{ id: string }, { address: string }>('getPlace', 12_000);
const categoriesDoc = doc(db, 'settings/categories');
const townDoc = doc(db, 'settings/weather');
const nightDoc = doc(db, 'settings/night');
const starsDoc = doc(db, 'settings/stars');

/** Open-Meteo needs no key and no account. It gets the place and the internet address of this device, and nothing else. */
async function askWeather(url: string, parts: Record<string, string>): Promise<unknown> {
  const answer = await fetch(`${url}?${new URLSearchParams(parts)}`, { signal: AbortSignal.timeout(20_000), referrerPolicy: 'no-referrer' });
  if (!answer.ok) throw new Error(`The weather service answered ${answer.status}.`);
  return answer.json();
}

/** The function takes no link from a caller, so a link that a person is trying waits in Firestore for a moment. */
async function tryLink<T>(path: string, link: string, isSaved: boolean, readIt: () => Promise<T>): Promise<T> {
  const place = doc(db, path);
  const written = setDoc(place, { newLink: link }, { merge: true });
  try {
    // With a bad connection the write waits for a better one, and does not fail.
    await Promise.race([written, new Promise((_, stop) => setTimeout(() => stop(new Error('No connection. Try again.')), 15_000))]);
    return await readIt();
  } finally {
    void (isSaved ? updateDoc(place, { newLink: deleteField() }) : deleteDoc(place)).catch(() => {});
  }
}

export const live: Backend = {
  listEvents: async (from, to) => (await list({ from, to })).events,
  listComingUp: async () => (await coming(null)).events,
  listHolidays: async () => (await holidays(null)).holidays,
  listSchoolDays: async (id) => (await school({ id, isNew: false, today: toDay(new Date()) })).dates,
  trySchoolLink: async (id, link, isSaved) => (await tryLink(`schools/${id}`, link, isSaved, () => school({ id, isNew: true, today: toDay(new Date()) }))).dates,
  listLinkedEvents: (id) => linked({ id, isNew: false, timeZone: timeZone() }),
  tryCalendarLink: (id, link, isSaved) => tryLink(`calendars/${id}`, link, isSaved, () => linked({ id, isNew: true, timeZone: timeZone() })),
  setGoing: (id, calendar, person, notAt) => setDoc(doc(db, 'notGoing', id), { calendar, out: { [person]: notAt ?? deleteField() } }, { merge: true }),
  changeSchool: (id, changes) => updateDoc(doc(db, 'schools', id), Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, value === undefined ? deleteField() : value]))),
  getEvent: async (id) => (await get({ id })).event,
  saveEvent: async (request) => void (await save(request)),
  deleteEvent: async (id) => void (await remove({ id })),
  watchCategories: (onChange) =>
    onSnapshot(
      categoriesDoc,
      (snap) => onChange(snap.data()?.items ?? DEFAULT_CATEGORIES),
      () => onChange(DEFAULT_CATEGORIES),
    ),
  saveCategories: (items) => setDoc(categoriesDoc, { items }),
  watchList: <N extends ListName>(name: N, onChange: (items: Lists[N][]) => void, onError: (message: string) => void) =>
    onSnapshot(
      collection(db, name),
      (snap) => onChange(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Lists[N])),
      (e) => onError(e.message),
    ),
  addItem: (name, { id, ...fields }) => setDoc(doc(db, name, id), fields),
  // Fails, rather than bringing the item back, if the other person has just deleted it.
  changeItem: (name, id, change) => updateDoc(doc(db, name, id), change),
  removeItems: (name, ids) => {
    const batch = writeBatch(db);
    ids.forEach((id) => batch.delete(doc(db, name, id)));
    return batch.commit();
  },
  saveGroceries: ({ lists = [], items = [], archive = [], moves = [], removeLists = [], removeItems = [], removeArchive = [] }) => {
    const batch = writeBatch(db);
    lists.forEach(({ id, ...fields }) => batch.set(doc(db, 'groceryLists', id), fields));
    items.forEach(({ id, ...fields }) => batch.set(doc(db, 'grocery', id), fields));
    moves.forEach(({ id, list }) => batch.update(doc(db, 'grocery', id), { list, done: false }));
    archive.forEach(({ id, ...fields }) => batch.set(doc(db, 'groceryArchive', id), fields));
    removeLists.forEach((id) => batch.delete(doc(db, 'groceryLists', id)));
    removeItems.forEach((id) => batch.delete(doc(db, 'grocery', id)));
    removeArchive.forEach((id) => batch.delete(doc(db, 'groceryArchive', id)));
    return batch.commit();
  },
  savePlan: (id, fields) => setDoc(doc(db, 'plans', id), fields, { merge: true }),
  watchChoreLog: (since, onChange, onError) =>
    onSnapshot(
      query(collection(db, 'choreLog'), where('doneOn', '>=', since)),
      (snap) => onChange(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as ChoreRecord)),
      (e) => onError(e.message),
    ),
  saveRecord: ({ id, ...fields }, once) => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'choreLog', id), fields);
    if (once) batch.update(doc(db, 'chores', fields.choreId), { [`finishedBy.${fields.person}`]: fields.doneOn });
    return batch.commit();
  },
  saveSteps: ({ id, checked: _checked, ...fields }, steps) => {
    const checked = Object.fromEntries(Object.entries(steps).map(([step, done]) => [step, done || deleteField()]));
    // An empty `checked` would remove all checks.
    return setDoc(doc(db, 'choreLog', id), { ...fields, ...(Object.keys(steps).length > 0 && { checked }) }, { merge: true });
  },
  removeRecord: ({ id, person, choreId }, once) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'choreLog', id));
    // `doneOn` is where a chore from before 2026-12-22 keeps it.
    if (once) batch.update(doc(db, 'chores', choreId), { [`finishedBy.${person}`]: deleteField(), doneOn: null });
    return batch.commit();
  },
  watchDinners: (since, onChange, onError) =>
    onSnapshot(
      query(collection(db, 'dinners'), where('day', '>=', since)),
      (snap) => onChange(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Dinner)),
      (e) => onError(e.message),
    ),
  saveDinners: (save, remove) => {
    const batch = writeBatch(db);
    save.forEach(({ id, ...fields }) => batch.set(doc(db, 'dinners', id), fields));
    remove.forEach((day) => batch.delete(doc(db, 'dinners', day)));
    return batch.commit();
  },
  readRecipe: async (request) => {
    await read(request).catch((error: unknown) => { throw readerError(error); });
  },
  askIdeas: (request) => read(request).then((answer) => answer as IdeasAnswer, (error: unknown) => { throw readerError(error); }),
  watchTown: (onChange) =>
    onSnapshot(
      townDoc,
      // With no connection and no copy, "no document" only means "not known".
      (snap) => (snap.exists() || !snap.metadata.fromCache) && onChange(readTown(snap.data())),
      () => {},
    ),
  // An empty document, not a deleted one: a phone with no connection must know that the town was removed.
  saveTown: (town) => setDoc(townDoc, town ?? {}),
  findTowns: async (text) =>
    readTowns(await askWeather('https://geocoding-api.open-meteo.com/v1/search', {
      name: text, count: '5', language: 'en', format: 'json',
      // Other countries have places with the same five numbers.
      ...(/^\d{5}$/.test(text) && { countryCode: 'US' }),
    })),
  getWeather: ({ latitude, longitude }) =>
    askWeather('https://api.open-meteo.com/v1/forecast', {
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,weather_code,is_day',
      hourly: 'temperature_2m,weather_code,is_day,precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      temperature_unit: 'fahrenheit',
      timezone: 'auto',
      timeformat: 'unixtime',
      // Today, seven more, and one for a copy that is kept past midnight.
      forecast_days: '9',
    }),
  findPlaces: async (search) => (await places(search)).places,
  getPlace: async (id) => (await address({ id })).address,
  watchNight: (onChange) =>
    onSnapshot(
      nightDoc,
      // As for the town: with no connection and no copy, nothing is known, and the Pi must keep its last times.
      (snap) => (snap.exists() || !snap.metadata.fromCache) && onChange(readNight(snap.data())),
      () => {},
    ),
  saveNight: (night) => setDoc(nightDoc, night),
  watchStars: (onChange) => onSnapshot(starsDoc, (snap) => onChange(readStars(snap.data())), () => {}),
  saveStars: (fields) => setDoc(starsDoc, fields, { merge: true }),
  listChoreLog: async (from, to) =>
    (await getDocs(query(collection(db, 'choreLog'), where('doneOn', '>=', from), where('doneOn', '<', to)))).docs.map((d) => ({ ...d.data(), id: d.id }) as ChoreRecord),
  saveBonuses: (child, bonuses) => setDoc(starsDoc, { children: { [child]: bonuses } }, { merge: true }),
  signOut: () => {
    clearSavedEvents();
    clearSavedWeather();
    clearSavedSchools();
    clearSavedLinked();
    clearSavedComing();
    void signOut(auth);
  },
};
