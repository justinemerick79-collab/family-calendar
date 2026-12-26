import { expect, test, type App } from './app';

async function openWeek(app: App) {
  await app.open();
  await app.page.getByRole('button', { name: 'Week', exact: true }).click();
}
const box = (app: App, day: string) => app.page.locator('.week-day').filter({ has: app.page.getByRole('button', { name: day, exact: true }) });

test('the week has two rows of four boxes, and the last box goes to the next seven days', async ({ app, page }) => {
  await openWeek(app);
  const boxes = await page.locator('.week-day, .week-next:visible').evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ x, y }) => [x, y]));
  const heads = await page.locator('.week-day .week-head').evaluateAll((all) => all.map((el) => el.clientHeight));
  expect(new Set(heads).size, 'a full day does not press its heading together').toBe(1);
  await expect(page.locator('.week-day .week-head').first()).toHaveAccessibleName('Wednesday, January 13');
  const next = page.getByRole('button', { name: /Next 7 days › ?Jan 20 – 26/ });
  if (!app.isWall) {
    expect(new Set(boxes.map(([x]) => x)).size).toBe(1);
    return expect(next).toBeHidden();
  }
  expect(boxes).toHaveLength(8);
  expect(new Set(boxes.map(([x]) => x)).size).toBe(4);
  expect(new Set(boxes.map(([, y]) => y)).size).toBe(2);
  await next.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jan 20 – 26, 2027');
});

const midnight = async (app: App) => {
  await app.page.clock.setSystemTime(new Date('2027-01-14T00:01:00-08:00'));
  await app.page.clock.runFor(6000);
  await expect(app.page.locator('.week-day .week-head').first()).toHaveAccessibleName('Thursday, January 14');
};

test('the week moves on at midnight', async ({ app }) => {
  await openWeek(app);
  await midnight(app);
  await expect(box(app, 'Wednesday, January 20')).toBeVisible();
});

test('a week that was opened some days ago starts with today too', async ({ app, page }) => {
  await openWeek(app);
  await page.getByRole('button', { name: 'Next week', exact: true }).click();
  await page.clock.setSystemTime(new Date('2027-01-22T08:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(page.locator('.week-day .week-head').first()).toHaveAccessibleName('Friday, January 22');
});

test('after midnight with no connection, the new week and "Today" still have their events', async ({ app, page, context }) => {
  await openWeek(app);
  await expect(box(app, 'Thursday, January 14')).toContainText('2 events');
  await context.setOffline(true);
  await midnight(app);
  await expect(box(app, 'Thursday, January 14')).toContainText('2 events');
  await expect(box(app, 'Tuesday, January 19')).toContainText('Soccer practice');
  await expect(page.locator('.sidebar .cards')).toContainText('Trash and recycling out');
});

test('a tap on an empty place adds an event on that day, and a tap on the date shows the day', async ({ app, page }) => {
  await openWeek(app);
  await expect(box(app, 'Thursday, January 14')).toContainText('2 events');
  await page.getByRole('button', { name: 'Friday, January 15' }).click();
  await expect(app.sheet()).toHaveAccessibleName('Friday, January 15');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  const friday = box(app, 'Friday, January 15');
  const { width, height } = (await friday.boundingBox())!;
  await friday.click({ position: { x: width / 2, y: height - 3 } });
  await expect(app.sheet()).toHaveAccessibleName('New event');
  await app.sheet().getByLabel('Title').fill('Bake sale');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(friday).toContainText('Bake sale');
});

test('with no connection, an empty place shows the day and starts no event', async ({ app, page, context }) => {
  await openWeek(app);
  await context.setOffline(true);
  await expect(page.getByRole('button', { name: '+ Add' })).toBeDisabled();
  const friday = box(app, 'Friday, January 15');
  const { width, height } = (await friday.boundingBox())!;
  await friday.click({ position: { x: width / 2, y: height - 3 } });
  await expect(app.sheet()).toHaveAccessibleName('Friday, January 15');
});

test('a card at the right of the calendar does not cover the clock', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  const check = async (day: string | RegExp) => {
    await page.getByRole('button', { name: day }).click();
    const card = (await app.sheet().boundingBox())!;
    expect(card.x + card.width).toBeLessThanOrEqual((await page.locator('.sidebar').boundingBox())!.x);
    await app.sheet().getByRole('button', { name: 'Close' }).click();
  };
  await check(/Saturday, January 16/);
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await check('Wednesday, January 13');
});
