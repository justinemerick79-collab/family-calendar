import { expect, test, type App } from './app';

const AFTERNOON = new Date('2027-01-13T16:10:00-08:00');
async function openDay(app: App, at = AFTERNOON) {
  await app.page.clock.setSystemTime(at);
  await app.open();
  await app.page.getByRole('button', { name: 'Day', exact: true }).click();
}
const hours = (app: App) => app.page.getByRole('region', { name: 'Hours' });
const column = (app: App, name: string) => hours(app).getByRole('group', { name, exact: true });
/** Where the line for now stands: 0 = just below the names, 1 = at the bottom. */
const lineAt = (app: App) => hours(app).evaluate((el) => {
  const [top, bottom] = [el.querySelector('.day-head')!.getBoundingClientRect().bottom, el.getBoundingClientRect().bottom];
  return (el.querySelector('.now-line')!.getBoundingClientRect().top - top) / (bottom - top);
});
/** At 4 PM the wall cannot scroll the line up to one third: the day ends. */
const atCurrentHour = async (app: App) => {
  expect(await lineAt(app)).toBeGreaterThan(0.3);
  expect(await lineAt(app)).toBeLessThan(0.4);
};
const tapHour = async (app: App, name: string, hour: number) => {
  const target = column(app, name);
  await hours(app).evaluate((el, h) => (el.scrollTop = (h / 24) * el.querySelector<HTMLElement>('.day-hours')!.offsetHeight - 60), hour);
  const { width, height } = (await target.boundingBox())!;
  await target.click({ position: { x: width / 2, y: ((hour + 0.7) / 24) * height } });
};

test('today opens at the current hour, and the line is at the right time', async ({ app, page }) => {
  await openDay(app);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(app.isWall ? 'Wednesday, January 13' : 'Wed, January 13');
  await expect(page.locator('.now-line')).toHaveText('4:10');
  await atCurrentHour(app);
  // The movie starts at 7:30 PM. On the scale of the hours, the line is 3 hours and 20 minutes above it.
  const gap = await hours(app).evaluate((el) => {
    const movie = [...el.querySelectorAll('.block')].find((b) => b.textContent!.includes('Movie night'))!;
    return (movie.getBoundingClientRect().top - el.querySelector('.now-line')!.getBoundingClientRect().top) / el.querySelector<HTMLElement>('.day-hours')!.offsetHeight * 24;
  });
  expect(gap).toBeCloseTo(3 + 1 / 3, 1);
  await hours(app).evaluate((el) => (el.scrollTop = 0));
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await atCurrentHour(app);
});

test('each person has a column, and an event for two is in both', async ({ app, page }) => {
  await openDay(app);
  if (!app.isWall) {
    await expect(hours(app).getByRole('button', { name: /Dentist/ })).toContainText(', for Sam, Alex');
    return expect(column(app, 'Sam')).toHaveCount(0);
  }
  for (const name of ['Sam', 'Alex']) await expect(column(app, name).getByRole('button', { name: /Dentist/ })).toBeAttached();
  await expect(column(app, 'Family').getByRole('button', { name: /Dentist/ })).toHaveCount(0);
  await expect(column(app, 'Family').getByRole('button')).toHaveCount(5);
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Sam' }).click();
  await expect(column(app, 'Alex')).toHaveCount(0);
  await expect(column(app, 'Sam')).toBeVisible();
  await expect(column(app, 'Family')).toBeVisible();
});

test('the arrows move one day, and another day opens at its first event', async ({ app, page }) => {
  await openDay(app);
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Next day' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('January 19');
  await expect(hours(app).getByRole('button', { name: /Soccer practice/ })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.now-line')).toHaveCount(0);
  // Friday has only an all-day event. It stands above the hours, which open at 7 AM.
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page.locator('.day-long').getByRole('button', { name: 'Grandma visits' })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.hour').filter({ hasText: /^7 AM$/ })).toBeInViewport();
  await expect(page.locator('.hour').filter({ hasText: /^5 AM$/ })).not.toBeInViewport();
});

test('a tap on an empty hour starts an event at that hour, for that person', async ({ app, page, context }) => {
  await openDay(app);
  const who = app.isWall ? 'Sam' : 'Events';
  await tapHour(app, who, 14);
  await expect(page.getByRole('dialog', { name: 'New event' })).toBeVisible();
  if (app.isWall) {
    await expect(page.getByRole('button', { name: 'Start time: 2 PM' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'End time: 3 PM' })).toBeVisible();
  } else {
    await expect(page.getByLabel('Start time')).toHaveValue('14:00');
    await expect(page.getByLabel('End time')).toHaveValue('15:00');
  }
  await expect(page.getByRole('group', { name: 'Who' }).getByRole('button', { name: app.isWall ? 'Sam' : 'Whole family' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await context.setOffline(true);
  await expect(page.getByRole('status')).toContainText('Offline');
  await tapHour(app, who, 14);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the wall goes back to today and the current hour after 3 minutes', async ({ app, page }) => {
  if (!app.isWall) return;
  await openDay(app);
  await hours(app).evaluate((el) => (el.scrollTop = 0));
  await page.clock.runFor(2 * 60_000);
  expect(await lineAt(app)).toBeGreaterThan(1);
  await page.clock.runFor(70_000);
  await atCurrentHour(app);
  await page.getByRole('button', { name: 'Next day' }).click();
  await page.clock.runFor(3 * 60_000 + 6000);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wednesday, January 13');
  await atCurrentHour(app);
});

test('with nobody in Settings there is one column, and a narrow window has one for all', async ({ app, page }) => {
  if (!app.isWall) return;
  await openDay(app);
  await page.setViewportSize({ width: 920, height: 720 });
  await expect(column(app, 'Family')).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const name of ['Sam', 'Alex']) {
    await page.getByRole('dialog', { name: 'Settings' }).getByRole('group', { name: 'Family' }).getByRole('button', { name }).click();
    await page.getByRole('button', { name: 'Remove person' }).click();
    await page.getByRole('button', { name: 'Yes, remove' }).click();
  }
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.day-column')).toHaveCount(1);
  await expect(page.locator('.day-names')).toHaveText('Family');
  // Nobody has it now, but it does not get lost.
  await expect(column(app, 'Family').getByRole('button', { name: /Dentist/ })).toBeAttached();
});

test('a sideways swipe on the hours moves one day', async ({ app, page, context }) => {
  if (app.isWall) return;
  await openDay(app);
  const { x, y, width, height } = (await hours(app).boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x: at, y: y + height * 0.8 }] });
  await send('touchStart', x + width - 40);
  for (let i = 1; i <= 8; i++) await send('touchMove', x + width - 40 - i * 25);
  await send('touchEnd');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thu, January 14');
});

test('the arrows stay in one place, also with many names and a long date', async ({ app, page }) => {
  if (!app.isWall) return;
  await openDay(app);
  const places = await page.evaluate(() => {
    const names = document.querySelector('.picker-people')!;
    const title = document.querySelector('.toolbar h1')!;
    return [2, 3, 4, 5, 6].map((people) => {
      while (names.children.length <= people) names.append(names.lastElementChild!.cloneNode(true));
      return new Set(['Friday, May 1', 'Saturday, January 16', 'Wednesday, September 30'].map((date) => {
        title.textContent = date;
        const { x, y } = document.querySelector('[aria-label="Next day"]')!.getBoundingClientRect();
        return `${x} ${y}`;
      })).size;
    });
  });
  expect(places).toEqual([1, 1, 1, 1, 1]);
});

test('badges fit in a short event', async ({ app }) => {
  // A person's column has no badges.
  if (app.isWall) return;
  await openDay(app);
  const cut = await hours(app).evaluate((el) => {
    const badges = el.querySelector<HTMLElement>('.block > .badges')!;
    const block = badges.parentElement!;
    // Half an hour in a narrow window of a computer, where an hour is 3.43rem.
    block.style.height = '1.71rem';
    return badges.getBoundingClientRect().bottom - block.getBoundingClientRect().bottom;
  });
  expect(cut).toBeLessThanOrEqual(0);
});
