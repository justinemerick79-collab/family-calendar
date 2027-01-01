import { expect, test, type App } from './app';

// With &report the demo has chore times on Monday and Saturday of this week, and on three days of last week.
// Alex has two chores at chore time. On Monday "Tidy your room" (2 stars) was not marked. Today is Wednesday, January 13.
const child = (app: App, name: string) => app.sheet().getByRole('group', { name, exact: true });
const day = (app: App, name: string) => child(app, 'Alex').getByRole('group', { name });
const stars = (app: App) => app.page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name: 'Alex' }).getByRole('button', { name: /Stars/ });
const start = async (app: App, options = '&report') => {
  await app.open(options);
  await app.openList('Tasks');
  await app.page.getByRole('button', { name: 'Week report' }).click();
};

test('the report shows each chore day of the week, with what was missed', async ({ app }) => {
  await start(app);
  await expect(app.sheet()).toContainText('Jan 11 – 17');
  await expect(child(app, 'Alex')).toContainText('1 chore missed');
  await expect(day(app, 'Monday: 1 of 2')).toContainText('Tidy your roomMissed');
  await expect(day(app, 'Monday: 1 of 2')).not.toContainText('Empty the dishwasher');
  // A day to come is never missed.
  await expect(day(app, 'Saturday: not yet')).toBeVisible();
  // Adults have no allowance.
  await expect(child(app, 'Sam')).toHaveCount(0);
});

test('last week is complete, and a week with no chore time says so', async ({ app }) => {
  await start(app);
  await app.sheet().getByRole('button', { name: 'Last week' }).click();
  await expect(app.sheet()).toContainText('Jan 4 – 10');
  await expect(child(app, 'Alex')).toContainText('All chores done');
  await expect(child(app, 'Alex')).not.toContainText('so far');
  for (const name of ['Monday', 'Wednesday', 'Saturday']) await expect(day(app, `${name}: 2 of 2`)).toBeVisible();
  await start(app, '');
  await expect(app.sheet()).toContainText('No chore time this week');
  await expect(child(app, 'Alex')).toHaveCount(0);
});

test('a parent corrects a missed chore on a phone: it counts with its stars and no bonus, and Undo takes it back', async ({ app }) => {
  await start(app);
  if (app.isWall) {
    // The children use the wall.
    await expect(app.sheet().getByRole('button')).toHaveText(['Close', 'This week', 'Last week']);
    return;
  }
  await app.sheet().getByRole('button', { name: 'Mark as done: Tidy your room' }).click();
  await expect(day(app, 'Monday: 2 of 2')).toContainText('Tidy your roomDone, corrected');
  await expect(child(app, 'Alex')).toContainText('All chores done so far');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  // 4 stars before, and 2 for the chore. The bonus for all chores of a day is not given afterwards.
  await expect(stars(app)).toContainText('6 stars');
  await app.page.getByRole('button', { name: 'Week report' }).click();
  await app.sheet().getByRole('button', { name: 'Undo: Tidy your room' }).click();
  await expect(child(app, 'Alex')).toContainText('1 chore missed');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await expect(stars(app)).toContainText('4 stars');
});

test('the chores of today are open until midnight, and only a day that is over can be corrected', async ({ app }) => {
  // A chore time on each day: Monday and Tuesday are over with nothing marked. A one-time task had the date of Tuesday.
  await start(app, '&choretime');
  await expect(child(app, 'Alex')).toContainText('5 chores missed');
  await expect(day(app, 'Tuesday: 0 of 3')).toContainText('Return the library books');
  await expect(day(app, 'Wednesday: 0 of 2 so far')).toBeVisible();
  await expect(day(app, 'Wednesday: 0 of 2 so far').getByRole('listitem')).toHaveCount(0);
  await expect(day(app, 'Thursday: not yet')).toBeVisible();
  await expect(app.sheet().getByRole('button', { name: /^Mark as done/ })).toHaveCount(app.isWall ? 0 : 5);
});

test('a child with no chores at chore time has one line, and one person shows alone', async ({ app, page }) => {
  await start(app, '&report&kids');
  await expect(child(app, 'Kim')).toHaveText('KKimNo chores this week');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'Kim' }).click();
  await page.getByRole('button', { name: 'Week report' }).click();
  await expect(child(app, 'Kim')).toBeVisible();
  await expect(child(app, 'Alex')).toHaveCount(0);
});

test('with no connection and no copy of the week, the report says what it needs', async ({ app, page, context }) => {
  await app.open('&report');
  await app.openList('Tasks');
  await page.evaluate(() => localStorage.removeItem('family-calendar-events'));
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Week report' }).click();
  await expect(app.sheet().getByRole('alert')).toHaveText('The report needs a connection');
  await context.setOffline(false);
  await expect(child(app, 'Alex')).toContainText('1 chore missed');
});
