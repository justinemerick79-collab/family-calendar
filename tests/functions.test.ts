import { expect, test, vi } from 'vitest';

// Each function starts its own process in the emulator.
vi.setConfig({ testTimeout: 30_000 });

// The real function code in the emulator. Each call here stops before Google Calendar or the place search: `functions/.env.local` has no real calendar.
const PROJECT = 'demo-family-calendar';
const url = (name: string) => `http://127.0.0.1:5001/${PROJECT}/us-central1/${name}`;
const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
/** The emulator does not check the signature. */
const tokenOf = (email: string, email_verified = true) => `${part({ alg: 'none', typ: 'JWT' })}.${part({ email, email_verified, sub: email, user_id: email, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, iat: 1, exp: 4_000_000_000 })}.`;

async function call(name: string, data: unknown, email: string | null = 'parent@example.com') {
  const answer = await fetch(url(name), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(email ? { Authorization: `Bearer ${tokenOf(email)}` } : {}) },
    body: JSON.stringify({ data }),
  });
  const body = (await answer.json()) as { error?: { status: string; message: string } };
  return body.error ? `${body.error.status}: ${body.error.message}` : body;
}

test('the one function sends each call to its own code, after the family check', async () => {
  const set = await fetch(`http://127.0.0.1:8085/v1/projects/${PROJECT}/databases/(default)/documents/config/access`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { emails: { arrayValue: { values: [{ stringValue: 'parent@example.com' }] } } } }),
  });
  expect(set.ok).toBe(true);

  expect(await call('family', { name: 'saveEvent', input: { id: '?' } })).toBe('INVALID_ARGUMENT: The event id is not valid.');
  expect(await call('family', { name: 'getPlace', input: { id: '?' } })).toBe('INVALID_ARGUMENT: The place id is not valid.');
  expect(await call('family', { name: 'findPlaces', input: { text: '' } })).toBe('INVALID_ARGUMENT: The text is not valid.');
  expect(await call('family', { name: 'listEvents', input: { from: 'x', to: 'y' } })).toBe('INVALID_ARGUMENT: The date range is not valid.');
  expect(await call('family', { name: 'listSchoolDays', input: { id: '' } })).toBe('INVALID_ARGUMENT: This school was not found.');
  expect(await call('family', { name: 'listLinkedEvents', input: { id: '' } })).toBe('INVALID_ARGUMENT: This calendar was not found.');

  // Not a call, and not a part of every object.
  for (const name of ['readRecipe', 'toString', 'constructor', '', 5, undefined]) {
    expect(await call('family', { name, input: {} }), String(name)).toBe('INVALID_ARGUMENT: This call is not known.');
  }
  expect(await call('family', null)).toBe('INVALID_ARGUMENT: This call is not known.');
});

test('a stranger and a visitor who is not signed in get nothing, with each name', async () => {
  const input = { name: 'saveEvent', input: { id: '?' } };
  expect(await call('family', input, 'stranger@example.com')).toBe('PERMISSION_DENIED: This account is not on the family list.');
  expect(await call('family', input, null)).toBe('UNAUTHENTICATED: Please sign in with Google.');
  const names = ['listEvents', 'listComingUp', 'listHolidays', 'listSchoolDays', 'listLinkedEvents', 'findPlaces', 'getPlace', 'getEvent', 'saveEvent', 'deleteEvent', 'readRecipe'];
  await Promise.all(names.map(async (name) => {
    expect(await call(name, {}, 'stranger@example.com'), name).toBe('PERMISSION_DENIED: This account is not on the family list.');
    expect(await call(name, {}, null), name).toBe('UNAUTHENTICATED: Please sign in with Google.');
  }));
});

test('the names from before still go to the right code', async () => {
  expect(await call('saveEvent', { id: '?' })).toBe('INVALID_ARGUMENT: The event id is not valid.');
  expect(await call('getEvent', { id: '?' })).toBe('INVALID_ARGUMENT: The event id is not valid.');
  expect(await call('deleteEvent', { id: '?' })).toBe('INVALID_ARGUMENT: The event id is not valid.');
  expect(await call('getPlace', { id: '?' })).toBe('INVALID_ARGUMENT: The place id is not valid.');
  expect(await call('findPlaces', { text: '' })).toBe('INVALID_ARGUMENT: The text is not valid.');
  expect(await call('listEvents', {})).toBe('INVALID_ARGUMENT: The date range is not valid.');
  expect(await call('listSchoolDays', { id: '' })).toBe('INVALID_ARGUMENT: This school was not found.');
  expect(await call('listLinkedEvents', { id: '' })).toBe('INVALID_ARGUMENT: This calendar was not found.');
});
