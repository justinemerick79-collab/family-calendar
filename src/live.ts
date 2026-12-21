import { signOut } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import type { CalEvent, SaveRequest } from '../functions/src/types';
import type { Backend } from './backend';
import { DEFAULT_CATEGORIES } from './categories';
import { auth, db, functions } from './firebase';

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
  signOut: () => void signOut(auth),
};
