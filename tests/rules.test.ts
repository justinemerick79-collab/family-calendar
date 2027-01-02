import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { afterAll, beforeAll, expect, test } from 'vitest';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-family-calendar',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled((c) =>
    setDoc(doc(c.firestore(), 'config/access'), { emails: ['parent@example.com'] }),
  );
});
afterAll(() => env?.cleanup());

const as = (email: string, email_verified = true) =>
  env.authenticatedContext(email, { email, email_verified }).firestore();

test('a family member can read and write settings, whatever the email case', async () => {
  await assertSucceeds(setDoc(doc(as('parent@example.com'), 'settings/app'), { a: 1 }));
  const snap = await assertSucceeds(getDoc(doc(as('Parent@Example.com'), 'settings/app')));
  expect(snap.data()).toEqual({ a: 1 });
});

test('strangers, unverified emails and signed-out visitors are refused', async () => {
  for (const db of [as('stranger@example.com'), as('parent@example.com', false), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(doc(db, 'settings/app')));
    await assertFails(setDoc(doc(db, 'settings/app'), { a: 2 }));
  }
});

test('the shared lists are for the family only', async () => {
  for (const name of ['grocery', 'groceryLists', 'groceryArchive', 'plans', 'chores', 'notes', 'people', 'choreLog', 'routines', 'goals', 'starBook', 'rewards', 'recipePrompts', 'dinners', 'meals', 'recipes', 'schools', 'calendars', 'notGoing']) {
    await assertSucceeds(setDoc(doc(as('parent@example.com'), `${name}/one`), { text: 'x' }));
    await assertSucceeds(getDocs(collection(as('parent@example.com'), name)));
    for (const db of [as('stranger@example.com'), env.unauthenticatedContext().firestore()]) {
      await assertFails(getDocs(collection(db, name)));
      await assertFails(setDoc(doc(db, `${name}/two`), { text: 'x' }));
    }
  }
});

test('a one-time chore keeps a separate mark for each person, and the log can be read from a day', async () => {
  // The same writes and query as live.ts, with real IDs, which have hyphens.
  const db = as('parent@example.com');
  const chore = doc(db, 'chores/once');
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  await setDoc(chore, { text: 'x', doneOn: '2026-01-01' });
  for (const [person, day] of [[a, '2026-12-21'], [b, '2026-12-22']] as const) {
    const batch = writeBatch(db);
    batch.set(doc(db, `choreLog/once_${person}_once`), { person, doneOn: day });
    batch.update(chore, { [`finishedBy.${person}`]: day });
    await assertSucceeds(batch.commit());
  }
  await updateDoc(chore, { [`finishedBy.${a}`]: deleteField(), doneOn: null });
  expect((await getDoc(chore)).data()).toEqual({ text: 'x', doneOn: null, finishedBy: { [b]: '2026-12-22' } });
  const recent = await getDocs(query(collection(db, 'choreLog'), where('doneOn', '>=', '2026-12-22')));
  expect(recent.docs.map((d) => d.data().person)).toEqual([b]);
});

test('two phones say who is not going to one event, and no answer is lost', async () => {
  // The same writes as setGoing in live.ts.
  const answer = doc(as('parent@example.com'), 'notGoing/c_1');
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  for (const out of [{ [a]: 'x' }, { [b]: 'y' }, { [a]: deleteField() }]) await assertSucceeds(setDoc(answer, { calendar: 'c', out }, { merge: true }));
  expect((await getDoc(answer)).data()).toEqual({ calendar: 'c', out: { [b]: 'y' } });
});

test('two devices check steps of one routine, and no check is lost', async () => {
  // The same writes as saveSteps in live.ts.
  const record = doc(as('parent@example.com'), 'choreLog/r_alex_2027-01-13');
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  await setDoc(record, { need: [a, b], checked: { [a]: true } }, { merge: true });
  await setDoc(record, { need: [a, b], checked: { [b]: true } }, { merge: true });
  // A change of the routine has no checks in it.
  await setDoc(record, { need: [a, b], stars: 2 }, { merge: true });
  expect((await getDoc(record)).data()).toEqual({ need: [a, b], stars: 2, checked: { [a]: true, [b]: true } });
  await setDoc(record, { checked: { [a]: deleteField() } }, { merge: true });
  expect((await getDoc(record)).data()!.checked).toEqual({ [b]: true });
});

test('a dinner moves in one change, and dinners can be read from a day', async () => {
  const db = as('parent@example.com');
  await setDoc(doc(db, 'dinners/2027-01-12'), { day: '2027-01-12', mealId: '', name: 'Leftovers' });
  const batch = writeBatch(db);
  batch.set(doc(db, 'dinners/2027-01-15'), { day: '2027-01-15', mealId: '', name: 'Leftovers' });
  batch.delete(doc(db, 'dinners/2027-01-12'));
  await assertSucceeds(batch.commit());
  const found = await assertSucceeds(getDocs(query(collection(db, 'dinners'), where('day', '>=', '2027-01-01'))));
  expect(found.docs.map((d) => d.id)).toEqual(['2027-01-15']);
});

test('only the function writes a reading, and its daily count is closed', async () => {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'recipeDrafts/m1'), { state: 'ready' });
    await setDoc(doc(c.firestore(), 'recipeUse/2027-01-13'), { count: 9 });
  });
  const db = as('parent@example.com');
  await assertSucceeds(getDocs(collection(db, 'recipeDrafts')));
  await assertFails(setDoc(doc(db, 'recipeDrafts/m1'), { state: 'ready' }));
  await assertFails(getDoc(doc(db, 'recipeUse/2027-01-13')));
  await assertFails(setDoc(doc(db, 'recipeUse/2027-01-13'), { count: 0 }));
  for (const other of [as('stranger@example.com'), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDocs(collection(other, 'recipeDrafts')));
    await assertFails(deleteDoc(doc(other, 'recipeDrafts/m1')));
  }
  await assertSucceeds(deleteDoc(doc(db, 'recipeDrafts/m1')));
});

test('nobody can read or change the family list from the app', async () => {
  const db = as('parent@example.com');
  await assertFails(getDoc(doc(db, 'config/access')));
  await assertFails(setDoc(doc(db, 'config/access'), { emails: ['stranger@example.com'] }));
});

test('two parents change one school, and no answer or day is lost', async () => {
  // The same writes as changeSchool in live.ts. An answer has words with spaces as its key.
  const school = doc(as('parent@example.com'), 'schools/two');
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  await setDoc(school, { name: 'Hill School', answers: {}, days: { [a]: { name: 'Old' } } });
  await updateDoc(school, { 'answers.first day prek k': 'normal', [`days.${b}`]: { name: 'New' } });
  await updateDoc(school, { 'answers.elem k 8 conferences': 'off', [`days.${a}`]: deleteField() });
  expect((await getDoc(school)).data()).toEqual({ name: 'Hill School', answers: { 'first day prek k': 'normal', 'elem k 8 conferences': 'off' }, days: { [b]: { name: 'New' } } });
});
