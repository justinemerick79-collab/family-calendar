import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

// The hosting emulator serves dist/ with the settings in firebase.json.
const get = (path: string) => fetch(`http://127.0.0.1:5185${path}`);

test('a missing app file is an error that no browser keeps', async () => {
  // Just after a deploy, a server can have the new page and not yet its files.
  const missing = await get('/assets/not-there.css');
  expect(missing.status).toBe(404);
  expect(missing.headers.get('cache-control')).toBe('no-cache');
});

test('the page and its files are served, and any other address opens the app', async () => {
  const css = readdirSync('dist/assets').find((f) => f.endsWith('.css'));
  expect((await get(`/assets/${css}`)).headers.get('content-type')).toContain('text/css');
  for (const path of ['/', '/any/address']) expect(await (await get(path)).text()).toContain('/assets/index-');
});
