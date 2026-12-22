import { signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import type { CalEvent, SaveRequest } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
import { clearSavedEvents } from './savedEvents';
import { auth, db, functions } from './firebase';
import type { ListName, Lists } from './lists';

const call = <In, Out>(name: string) => {
  const run = httpsCallable<In, Out>(functions, name, { timeout: 20_000 });
  return async (input: In) => (await run(input)).data;
};
const list = call<{ from: string; to: string }, { events: CalEvent[] }>('listEvents');
const get = call<{ id: string }, { event: CalEvent }>('getEvent');
const save = call<SaveRequest, unknown>('saveEvent');
const remove = call<{ id: string }, unknown>('deleteEvent');
const categoriesDoc = doc(db, 'settings/categories');

export const live: Backend = {
  listEvents: async (from, to) => (await list({ from, to })).events,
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
  signOut: () => {
    clearSavedEvents();
    void signOut(auth);
  },
};
