import { chromium, type Browser, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';

// Two tabs of one browser, with the Firestore settings of the app (src/tabs.ts), in the emulator.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const PORT = 5186;
const DOCS = 'http://127.0.0.1:8085/v1/projects/demo-tabs/databases/(default)/documents';
const write = async (path: string, fields: object) =>
  expect((await fetch(`${DOCS}/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) })).ok).toBe(true);
const town = (name: string) => write('settings/weather', { name: { stringValue: name } });

let server: ViteDevServer;
let browser: Browser;
beforeAll(async () => {
  server = await createServer({ root: 'tests/tabs', configFile: false, logLevel: 'silent', server: { port: PORT, strictPort: true, fs: { allow: ['.'] } } });
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome' });
  await write('config/access', { emails: { arrayValue: { values: [{ stringValue: 'parent@example.com' }] } } });
});
afterAll(async () => {
  await browser?.close();
  await server?.close();
});

test('a tab gets what is new while another tab of the browser has lost its connection', async () => {
  const context = await browser.newContext();
  const open = async () => {
    const page = await context.newPage();
    await page.goto(`http://localhost:${PORT}/`);
    return page;
  };
  const shows = (page: Page, name: string) => expect.poll(() => page.title(), { timeout: 20_000 }).toBe(name);
  await town('First');
  const first = await open();
  await shows(first, 'First');
  const second = await open();
  await shows(second, 'First');

  // The first tab is awake, but nothing reaches it. Each tab must still get its own news.
  const session = await context.newCDPSession(first);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await town('Second');
  await shows(second, 'Second');
  await second.reload();
  await shows(second, 'Second');
  await shows(await open(), 'Second');
});

test('the only tab keeps its copy on the device when it loads again', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const lost: string[] = [];
  page.on('console', (message) => message.text().includes('Falling back to memory cache') && lost.push(message.text()));
  await town('Home');
  await page.goto(`http://localhost:${PORT}/`);
  for (let i = 0; i < 3; i++) {
    await page.reload();
    await expect.poll(() => page.title(), { timeout: 20_000 }).toBe('Home');
  }
  expect(lost).toEqual([]);
});
