import { expect, test, type App } from './app';

const MINUTE = 60_000;
const inSidebar = (app: App) => app.page.locator('.sidebar').getByRole('group', { name: 'Timer' });
const small = (app: App) => app.page.getByRole('button', { name: /^Timer, / });
/** The timer where it normally is: the sidebar, or the small disc of a phone. */
const shown = (app: App) => (app.isWall ? inSidebar(app) : small(app));
const digits = (app: App) => app.sheet().getByRole('timer');
const part = async (app: App) => Number(await app.sheet().locator('.timer-face').getAttribute('data-part'));
const choices = async (app: App) => {
  await app.page.getByRole('button', { name: 'Timer', exact: true }).click();
  return app.isWall ? inSidebar(app) : app.sheet();
};
const start = async (app: App, minutes: number) => (await choices(app)).getByRole('button', { name: `Start ${minutes} minutes` }).click();
const enlarge = async (app: App) => (app.isWall ? inSidebar(app).getByRole('button', { name: 'Make larger' }) : small(app)).click();

test('it starts small, opens as a pop-out in the center, and a touch outside makes it small again', async ({ app, page }) => {
  await app.open();
  await start(app, 15);
  await expect(app.sheet()).toHaveCount(0);
  await expect(shown(app)).toBeInViewport();
  await enlarge(app);
  const box = (await app.sheet().boundingBox())!;
  const { width, height } = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - height / 2)).toBeLessThan(2);
  expect(box.height).toBeLessThan(height);
  await page.mouse.click(width / 2, 3);
  await expect(app.sheet()).toHaveCount(0);
  await expect(shown(app)).toBeVisible();
});

test('the numbers go clockwise, and the red goes back to 0', async ({ app }) => {
  await app.open();
  await start(app, 15);
  await enlarge(app);
  const face = app.sheet().locator('.timer-face');
  const x = async (minute: string) => Number(await face.locator('text').filter({ hasText: new RegExp(`^${minute}$`) }).getAttribute('x'));
  expect(await x('15')).toBeGreaterThan(100);
  expect(await x('45')).toBeLessThan(100);
  const red = await face.locator('.timer-red').evaluate((el) => (el as SVGPathElement).getBBox().x);
  expect(red).toBeGreaterThanOrEqual(99.9);
});

test('choices that nobody uses close by themselves', async ({ app, page }) => {
  await app.open();
  const place = await choices(app);
  await expect(place).toBeVisible();
  await page.clock.runFor(MINUTE + 1000);
  await expect(place).toHaveCount(0);
});

test('the red part is the share of an hour that is left', async ({ app, page }) => {
  await app.open();
  await start(app, 15);
  await enlarge(app);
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
  const place = await choices(app);
  await place.getByRole('button', { name: 'One minute more' }).click();
  await place.getByRole('button', { name: 'Start', exact: true }).click();
  await enlarge(app);
  await expect(digits(app)).toHaveText(/^(26:00|25:5\d)$/);
});

test('a small timer stays in sight and is correct after a reload', async ({ app, page }) => {
  await app.open();
  await start(app, 20);
  await page.clock.runFor(5 * MINUTE);
  await page.reload();
  await expect(shown(app)).toBeInViewport();
  await enlarge(app);
  await expect(digits(app)).toHaveText(/^(15:00|14:5\d)$/);
});

test('a paused timer does not move', async ({ app, page }) => {
  await app.open();
  await start(app, 10);
  await enlarge(app);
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
  await page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Recital');
  await page.clock.runFor(5 * MINUTE);
  const up = page.getByRole('dialog', { name: 'Time is up' });
  await expect(up).toBeVisible();
  await page.clock.runFor(MINUTE + 1000);
  await expect(up).toHaveCount(0);
  await expect(app.sheet().getByLabel('Title')).toHaveValue('Recital');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await expect(shown(app)).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(app.sheet()).toBeVisible();
});

test('a stop by mistake can be undone', async ({ app, page }) => {
  await app.open();
  await start(app, 30);
  await enlarge(app);
  await app.sheet().getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'Undo stop' }).click();
  await expect(shown(app)).toBeVisible();
  await enlarge(app);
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
  const old = page.locator('body[data-old]');
  for (let i = 0; i < 3; i++) await page.clock.runFor(6 * MINUTE);
  await expect(old).toHaveCount(1);
  await enlarge(app);
  await app.sheet().getByRole('button', { name: 'Stop' }).click();
  await page.clock.runFor(2 * MINUTE);
  await expect(old).toHaveCount(0);
});

test('the timer fits the narrow sidebar of a laptop', async ({ app, page }) => {
  if (!app.isWall) return;
  await page.setViewportSize({ width: 1280, height: 720 });
  await app.open();
  const card = inSidebar(app);
  const cut = () => card.evaluate((el) => [...el.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().right > innerWidth - 8).length);
  await choices(app);
  await expect(card.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  expect(await cut()).toBe(0);
  await card.getByRole('button', { name: 'Start 60 minutes' }).click();
  await expect(card.getByRole('timer')).toHaveText(/^(60:00|59:5\d)$/);
  expect(await cut()).toBe(0);
});
