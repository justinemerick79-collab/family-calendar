import { expect, test, type App } from './app';

const NOVEMBER = new Date('2027-11-25T08:00:00-08:00');
async function openAt(app: App, at: Date, options = '') {
  await app.page.clock.setSystemTime(at);
  await app.page.goto(`/?demo${app.isWall ? '&wall' : ''}${options}`);
  await expect(app.page.locator('.view')).toHaveAttribute('aria-busy', 'false');
}
const view = (app: App, name: string) => app.page.getByRole('button', { name, exact: true }).click();

test('a holiday has its name in each view, and is not an event', async ({ app, page }) => {
  await openAt(app, NOVEMBER);
  await expect(page.getByRole('button', { name: /^Thursday, November 25, \d+ events?, Thanksgiving Day$/ })).toBeVisible();
  await expect(page.locator('.cell.today .holiday')).toBeVisible({ visible: app.isWall });
  if (app.isWall) await expect(page.locator('.now-part')).toContainText('Thanksgiving Day');
  await expect(page.locator('.chip').filter({ hasText: 'Thanksgiving' })).toHaveCount(0);
  await view(app, 'Week');
  await expect(page.locator('.week-day.today .week-head')).toContainText('Thanksgiving Day');
  await page.getByRole('button', { name: 'Thursday, November 25, Thanksgiving Day' }).click();
  await expect(app.sheet().locator('.holiday')).toHaveText('Thanksgiving Day');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await view(app, 'Day');
  await expect(page.locator('.day-head .holiday')).toHaveText('Thanksgiving Day');
});

test('with no answer, the saved holidays stay, and with none the calendar still works', async ({ app, page }) => {
  await openAt(app, NOVEMBER, '&noholidays');
  await expect(page.getByRole('button', { name: /^Thursday, November 25, \d+ events?$/ })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await openAt(app, NOVEMBER);
  const named = page.getByRole('button', { name: /November 25, .*Thanksgiving Day/ });
  await expect(named).toBeVisible();
  // Two days later the copy is old, and Google does not answer.
  await openAt(app, new Date('2027-11-27T08:00:00-08:00'), '&noholidays');
  await expect(named).toBeVisible();
});

test('Settings chooses all holidays, only the public ones, or none', async ({ app, page }) => {
  await openAt(app, NOVEMBER);
  const friday = (name: string) => page.locator(`.day-number[aria-label^="Friday, November 26"]${name}`);
  await expect(friday('[aria-label$="Black Friday"]')).toHaveCount(1);
  const choose = async (name: string) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await app.sheet().getByRole('group', { name: 'US holidays' }).getByRole('button', { name }).click();
    await app.sheet().getByRole('button', { name: 'Close' }).click();
  };
  await choose('Public only');
  await expect(friday('[aria-label$="Black Friday"]')).toHaveCount(0);
  await expect(page.locator('.day-number[aria-label$="Thanksgiving Day"]')).toHaveCount(1);
  await choose('None');
  await openAt(app, NOVEMBER);
  await expect(page.locator('.day-number[aria-label$="Thanksgiving Day"]')).toHaveCount(0);
});

test('the name under today\'s date does not touch the weather', async ({ app, page }) => {
  await openAt(app, NOVEMBER);
  if (app.isWall) await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator('.now-part .weather')).toContainText('42°');
  const [date, name, weather] = await Promise.all(['.date', '.holiday', '.weather'].map(async (part) => (await page.locator(`.now-part ${part}`).boundingBox())!));
  expect(name!.y).toBeGreaterThanOrEqual(date!.y + date!.height);
  expect(weather!.y).toBeGreaterThanOrEqual(name!.y + name!.height);
});

test('an app that opened out of sight asks for the holidays when a person looks at it', async ({ app, page }) => {
  await page.addInitScript(() => {
    let hidden = true;
    Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible') });
    Object.assign(window, { look: () => { hidden = false; document.dispatchEvent(new Event('visibilitychange')); } });
  });
  await app.page.clock.setSystemTime(NOVEMBER);
  await page.goto(`/?demo${app.isWall ? '&wall' : ''}`);
  await expect(page.locator('.day-number')).toHaveCount(35);
  await page.evaluate('look()');
  await expect(page.locator('.day-number[aria-label$="Thanksgiving Day"]')).toHaveCount(1);
});
