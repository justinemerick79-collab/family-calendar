import { expect, test, type App } from './app';

/** The calendar and the chores of a phone each have the names, but only one is in sight. */
const names = (app: App) => app.page.getByRole('group', { name: 'Show', exact: true });
const show = (app: App, name: string) => names(app).getByRole('button', { name }).click();
const today = (app: App) => app.page.locator('.sidebar .cards');
const save = (app: App) => app.sheet().getByRole('button', { name: 'Save' }).click();

test('one person shows with the events of the whole family, and everyone comes back', async ({ app, page }) => {
  if (app.isWall) await page.setViewportSize({ width: 3440, height: 2600 });
  await app.open();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const week = page.locator('.week');
  await show(app, 'Sam');
  await expect(week.getByText('Soccer practice')).toHaveCount(0);
  await expect(week.getByText('Dentist')).toBeVisible();
  await expect(week.getByText('Movie night')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Today for Sam' })).toBeVisible();
  await page.getByRole('button', { name: 'Tuesday, January 19' }).click();
  await expect(app.sheet()).toContainText('Only Sam and the whole family.');
  await expect(app.sheet()).toContainText('Nothing planned.');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await show(app, 'Everyone');
  await expect(week.getByText('Soccer practice')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
});

test('the chores follow the person, and keep the ones for anyone', async ({ app, page }) => {
  await app.open();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Tasks' }).click();
  const group = (name: string) => page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name, exact: true });
  await show(app, 'Sam');
  await expect(group('Sam')).toBeVisible();
  await expect(group('Anyone')).toBeVisible();
  await expect(group('Alex')).toHaveCount(0);
  await page.getByRole('button', { name: 'All tasks' }).click();
  await expect(app.sheet()).toContainText('Feed the cat');
});

test('an event or chore for someone else is never hidden after a save', async ({ app, page }) => {
  await app.open();
  await show(app, 'Alex');
  await page.getByRole('button', { name: '+ Add', exact: true }).click();
  await app.sheet().getByLabel('Title').fill('Haircut');
  await app.sheet().getByRole('group', { name: 'Who' }).getByRole('button', { name: 'Sam' }).click();
  await save(app);
  await expect(today(app)).toContainText('Haircut');
  await expect(names(app).getByRole('button', { name: 'Everyone' })).toHaveAttribute('aria-pressed', 'true');

  await show(app, 'Alex');
  await app.openList('Tasks');
  await page.getByRole('button', { name: 'Add task' }).click();
  await app.sheet().getByLabel('Chore').fill('Wash the car');
  await app.sheet().getByRole('group', { name: 'Who' }).getByRole('button', { name: 'Sam' }).click();
  await save(app);
  await expect(page.getByRole('checkbox', { name: /Wash the car/ })).toBeVisible();
});

test('the wall goes back to everyone by itself, and a phone keeps the person', async ({ app, page }) => {
  await app.open();
  await show(app, 'Alex');
  await page.clock.runFor(4 * 60_000);
  await expect(names(app).getByRole('button', { name: app.isWall ? 'Everyone' : 'Alex' })).toHaveAttribute('aria-pressed', 'true');
});

test('a removed person does not leave the calendar filtered', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Add person' }).click();
  const person = page.getByRole('dialog', { name: 'Add person' });
  await person.getByLabel('Name').fill('Robin');
  await person.getByRole('button', { name: 'Save' }).click();
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await show(app, 'Robin');
  await expect(page.getByRole('heading', { name: 'Today for Robin' })).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('group', { name: 'Family' }).getByRole('button', { name: 'Robin' }).click();
  await page.getByRole('button', { name: 'Remove person' }).click();
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
});
