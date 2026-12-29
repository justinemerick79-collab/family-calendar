import AxeBuilder from '@axe-core/playwright';
import { expect, test, type App } from './app';

// The demo day is Wednesday, January 13, 2027. With &linked, Sam has hockey tonight, and Alex and Sam have soccer.
const NOW = new Date('2027-01-13T08:00:00-08:00');
async function openAt(app: App, options = '') {
  // High enough that the week shows all of today, with nothing behind "+3 more".
  if (app.isWall) await app.page.setViewportSize({ width: 3440, height: 2600 });
  await app.page.clock.setSystemTime(NOW);
  await app.page.goto(`/?demo${app.isWall ? '&wall' : ''}${options}`);
  await expect(app.page.locator('.view')).toHaveAttribute('aria-busy', 'false');
}
const press = (app: App, name: string | RegExp) => app.sheet().last().getByRole('button', { name, exact: true }).click();
const view = (app: App, name: string) => app.page.getByRole('group', { name: 'View' }).getByRole('button', { name, exact: true }).click();
const axe = async (app: App) =>
  expect((await new AxeBuilder({ page: app.page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
const weekChip = (app: App, title: string) => app.page.locator('.week-day .chip').filter({ hasText: title });

test('a parent adds a calendar from a link, and its events show', async ({ app, page }) => {
  await openAt(app);
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await app.sheet().getByRole('button', { name: '+ Add calendar' }).click();
  const form = app.sheet().last();
  await press(app, 'Save');
  await expect(form.getByRole('alert')).toContainText('name');
  await form.getByLabel('Name', { exact: true }).fill('Hockey');
  await form.getByLabel('Calendar link').fill('https://example.com/page');
  await press(app, 'Read');
  await expect(form.getByRole('alert')).toContainText('not a calendar link');
  await form.getByLabel('Calendar link').fill('webcal://example.com/newids.ics');
  await press(app, 'Save');
  await expect(form.getByRole('alert')).toContainText('Tap "Read"');
  await press(app, 'Read');
  // The link that is being read is thrown away afterwards, so a save must wait.
  await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  await expect(form.getByRole('status')).toContainText('Found 3 events.');
  await expect(form.getByRole('status')).toContainText('Wed, Jan 13, 8:15 PM: Ice Hogs at Polar Kings');
  await expect(form.getByRole('status')).toContainText('If a game moves, it shows as going again.');
  await form.getByRole('group', { name: 'Who', exact: true }).getByRole('button', { name: 'Sam' }).click();
  await form.getByRole('group', { name: 'Color' }).getByRole('button').nth(1).click();
  await axe(app);
  await press(app, 'Save');
  await expect(app.sheet().getByRole('button', { name: /^Hockey/ })).toContainText('Sam · Updated 8 AM');
  await press(app, 'Close');
  await view(app, 'Week');
  await expect(weekChip(app, 'Ice Hogs')).toContainText('8:15 – 9:30 PM');
  await expect(weekChip(app, 'Ice Hogs')).toContainText('for Sam');
  await view(app, 'Day');
  await expect(page.locator('.day .chip').filter({ hasText: 'Ice Hogs' })).toBeAttached();
});

test('one tap says "not going", and one more takes it back', async ({ app, page }) => {
  await openAt(app, '&linked');
  const today = page.getByRole('button', { name: /January 13, \d+ events?/ }).first();
  const count = async () => Number(/(\d+) event/.exec((await today.getAttribute('aria-label'))!)![1]);
  await view(app, 'Week');
  await expect(weekChip(app, 'Ice Hogs')).toHaveCount(1);
  await view(app, 'Month');
  const before = await count();
  await view(app, 'Week');
  await weekChip(app, 'Ice Hogs').click();
  await expect(app.sheet()).toContainText('From Hockey');
  await expect(app.sheet().getByRole('button', { name: /Edit|Delete/ })).toHaveCount(0);
  await axe(app);
  await press(app, 'Sam is going');
  await expect(app.sheet().getByRole('button', { name: 'Sam is not going' })).toHaveAttribute('aria-pressed', 'false');
  await press(app, 'Close');
  await expect(weekChip(app, 'Ice Hogs')).toHaveClass(/\bout\b/);
  await expect(weekChip(app, 'Ice Hogs')).toContainText('Not going: ');
  await expect(weekChip(app, 'Ice Hogs').locator('.what')).toHaveCSS('text-decoration-line', 'line-through');
  if (app.isWall) await expect(page.locator('.today-part .chip').filter({ hasText: 'Ice Hogs' })).toHaveCount(0);
  await axe(app);
  await view(app, 'Month');
  expect(await count()).toBe(before - 1);
  await view(app, 'Week');
  await weekChip(app, 'Ice Hogs').click();
  await press(app, 'Sam is not going');
  await press(app, 'Close');
  await expect(weekChip(app, 'Ice Hogs')).not.toHaveClass(/\bout\b/);
  if (app.isWall) await expect(page.locator('.today-part .chip').filter({ hasText: 'Ice Hogs' })).toBeVisible();
});

test('with one of two people out, only that person sees it faded', async ({ app, page }) => {
  await openAt(app, '&linked');
  await view(app, 'Week');
  await weekChip(app, 'Indoor soccer').click();
  await press(app, 'Alex is going');
  await press(app, 'Close');
  await expect(weekChip(app, 'Indoor soccer')).not.toHaveClass(/\bout\b/);
  await expect(weekChip(app, 'Indoor soccer').locator('.badges')).toContainText('for Sam');
  await expect(weekChip(app, 'Indoor soccer').locator('.badges')).not.toContainText('Alex');
  if (app.isWall) {
    await view(app, 'Day');
    await expect(page.getByRole('group', { name: 'Alex' }).locator('.chip.out')).toHaveCount(1);
    await expect(page.getByRole('group', { name: 'Sam' }).locator('.chip.out')).toHaveCount(0);
    await view(app, 'Week');
  }
  await page.locator('.picker-people').first().getByRole('button', { name: 'Alex' }).click();
  await expect(weekChip(app, 'Indoor soccer')).toHaveClass(/\bout\b/);
});

test('after a hide the answers come back, and a removed calendar is gone', async ({ app, page }) => {
  await openAt(app, '&linked');
  await view(app, 'Week');
  await weekChip(app, 'Ice Hogs').click();
  await press(app, 'Sam is going');
  await press(app, 'Close');
  const open = async () => {
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await app.sheet().getByRole('button', { name: /^Hockey/ }).click();
  };
  for (const shows of [0, 1]) {
    await open();
    await app.sheet().last().getByRole('switch', { name: /Show in the calendar/ }).click();
    await press(app, 'Save');
    await press(app, 'Close');
    await expect(weekChip(app, 'Ice Hogs')).toHaveCount(shows);
  }
  await expect(weekChip(app, 'Ice Hogs')).toHaveClass(/\bout\b/);
  await open();
  await press(app, 'Remove calendar');
  await press(app, 'Yes, remove it');
  await expect(app.sheet().getByRole('button', { name: /^Hockey/ })).toHaveCount(0);
  await press(app, 'Close');
  await expect(weekChip(app, 'Ice Hogs')).toHaveCount(0);
  await expect(weekChip(app, 'Indoor soccer')).toHaveCount(1);
});

test('with no answer from the link, the last copy stays, and Settings says so after two days', async ({ app, page }) => {
  await openAt(app, '&linked');
  await view(app, 'Week');
  await expect(weekChip(app, 'Polar Kings vs Blades')).toHaveCount(1);
  await page.clock.setSystemTime(new Date('2027-01-15T09:00:00-08:00'));
  await page.goto(`/?demo${app.isWall ? '&wall' : ''}&linked&nolinked`);
  await view(app, 'Week');
  await expect(weekChip(app, 'Polar Kings vs Blades')).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await expect(app.sheet().getByRole('button', { name: /^Hockey/ })).toContainText('The link has not answered for two days.');
});

test('the answer can change with no connection', async ({ app, context }) => {
  await openAt(app, '&linked');
  await view(app, 'Week');
  await expect(weekChip(app, 'Ice Hogs')).toHaveCount(1);
  await context.setOffline(true);
  await weekChip(app, 'Ice Hogs').click();
  await press(app, 'Sam is going');
  await press(app, 'Close');
  await expect(weekChip(app, 'Ice Hogs')).toHaveClass(/\bout\b/);
  await context.setOffline(false);
});

test('in a month, an event that nobody goes to is below the others', async ({ app, page }) => {
  await openAt(app, '&linked');
  await app.day('January 22').first().click();
  await app.sheet().getByRole('button', { name: /Winter tournament/ }).click();
  await press(app, 'Sam is going');
  await press(app, 'Close');
  // A day with only this event has a count of 0, and no dot on a phone.
  await expect(app.day('January 24').first()).toHaveAccessibleName(/ 0 events/);
  await expect(page.locator('.cell', { has: app.day('January 24') }).locator('.dots i')).toHaveCount(0);
  const cells = await page.locator('.cell').evaluateAll((all) => all.map((cell) => [...cell.querySelectorAll('.chip')].map((chip) => chip.classList.contains('out'))));
  expect(cells.flat()).toContain(true);
  for (const outs of cells) expect(outs).toEqual([...outs].sort((a, b) => Number(a) - Number(b)));
});
