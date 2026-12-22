import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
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
  for (const name of ['grocery', 'chores', 'notes', 'people']) {
    await assertSucceeds(setDoc(doc(as('parent@example.com'), `${name}/one`), { text: 'x' }));
    await assertSucceeds(getDocs(collection(as('parent@example.com'), name)));
    for (const db of [as('stranger@example.com'), env.unauthenticatedContext().firestore()]) {
      await assertFails(getDocs(collection(db, name)));
      await assertFails(setDoc(doc(db, `${name}/two`), { text: 'x' }));
    }
  }
});

test('nobody can read or change the family list from the app', async () => {
  const db = as('parent@example.com');
  await assertFails(getDoc(doc(db, 'config/access')));
  await assertFails(setDoc(doc(db, 'config/access'), { emails: ['stranger@example.com'] }));
});
