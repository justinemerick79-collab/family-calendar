import { expect, test, type App } from './app';

const MINUTE = 60_000;
const digits = (app: App) => app.page.getByRole('timer');
const part = async (app: App) => Number(await app.page.locator('.timer-face').getAttribute('data-part'));
const small = (app: App) => app.page.getByRole('button', { name: /^Timer, / });
const start = async (app: App, minutes: number) => {
  await app.page.getByRole('button', { name: 'Timer', exact: true }).click();
  await app.sheet().getByRole('button', { name: `Start ${minutes} minutes` }).click();
};

test('the red part is the share of an hour that is left', async ({ app, page }) => {
  await app.open();
  await start(app, 15);
  await expect(digits(app)).toHaveText('15:00');
  expect(await part(app)).toBeCloseTo(0.25, 2);
  await page.clock.runFor(5 * MINUTE);
  await expect(digits(app)).toHaveText(/^(10:00|9:5\d)$/);
  expect(await part(app)).toBeCloseTo(1 / 6, 2);
  await app.sheet().getByRole('button', { name: 'Add 1 minute' }).click();
  await expect(digits(app)).toHaveText(/^(11:00|10:5\d)$/);
});

test('any number of minutes can be set', async ({ app }) => {
  await app.open();
  await app.page.getByRole('button', { name: 'Timer', exact: true }).click();
  await app.sheet().getByRole('button', { name: 'One minute more' }).click();
  await app.sheet().getByRole('button', { name: 'Start', exact: true }).click();
  await expect(digits(app)).toHaveText(/^(26:00|25:5\d)$/);
});

test('a small timer stays in sight and is correct after a reload', async ({ app, page }) => {
  await app.open();
  await start(app, 20);
  await app.sheet().getByRole('button', { name: 'Make small' }).click();
  await page.clock.runFor(5 * MINUTE);
  await page.reload();
  await expect(small(app)).toBeInViewport();
  await small(app).click();
  await expect(digits(app)).toHaveText(/^(15:00|14:5\d)$/);
});

test('a paused timer does not move', async ({ app, page }) => {
  await app.open();
  await start(app, 10);
  await app.sheet().getByRole('button', { name: 'Pause' }).click();
  const before = await digits(app).textContent();
  await page.clock.runFor(10 * MINUTE);
  await expect(digits(app)).toHaveText(before!);
  await app.sheet().getByRole('button', { name: 'Go on' }).click();
  await page.clock.runFor(MINUTE);
  await expect(digits(app)).toHaveText(/^(9:00|8:5\d)$/);
});

test('at zero it opens over a form, keeps the typed text, and closes by itself', async ({ app, page }) => {
  await app.open();
  await start(app, 5);
  await app.sheet().getByRole('button', { name: 'Make small' }).click();
  await page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Recital');
  await page.clock.runFor(5 * MINUTE);
  const up = page.getByRole('dialog', { name: 'Time is up' });
  await expect(up).toBeVisible();
  await page.clock.runFor(MINUTE + 1000);
  await expect(up).toHaveCount(0);
  await expect(app.sheet().getByLabel('Title')).toHaveValue('Recital');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await expect(small(app)).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(app.sheet()).toBeVisible();
});

test('a stop by mistake can be undone', async ({ app, page }) => {
  await app.open();
  await start(app, 30);
  await app.sheet().getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'Undo stop' }).click();
  await expect(small(app)).toBeVisible();
  await small(app).click();
  await app.sheet().getByRole('button', { name: 'Stop' }).click();
  await page.clock.runFor(6000);
  await expect(page.getByRole('button', { name: 'Undo stop' })).toHaveCount(0);
});

test('a new version waits for the timer', async ({ app, page }) => {
  // The update check runs only in the published app, so turn it on here and offer a new version.
  await page.route('**/src/useAutoUpdate.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('!import.meta.env.PROD', 'false');
    await route.fulfill({ response, body });
  });
  await page.route((url) => url.pathname === '/', (route) =>
    route.request().resourceType() === 'fetch' ? route.fulfill({ contentType: 'text/html', body: '/assets/index-new' }) : route.continue());
  await app.open();
  await page.evaluate(() => (document.body.dataset.old = 'yes'));
  await start(app, 60);
  await app.sheet().getByRole('button', { name: 'Make small' }).click();
  const old = page.locator('body[data-old]');
  for (let i = 0; i < 3; i++) await page.clock.runFor(6 * MINUTE);
  await expect(old).toHaveCount(1);
  await small(app).click();
  await app.sheet().getByRole('button', { name: 'Stop' }).click();
  await page.clock.runFor(2 * MINUTE);
  await expect(old).toHaveCount(0);
});
