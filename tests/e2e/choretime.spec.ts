import { expect, test, type App } from './app';

const MINUTE = 60_000;
/** Nobody touches the screen. The jump is fast, and the last seconds run as usual. */
const wait = async (app: App, minutes: number) => {
  await app.page.clock.fastForward(minutes * MINUTE - 12_000);
  await app.page.clock.runFor(12_000);
};
const rail = (app: App, name: string) => app.page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name });
const now = (app: App) => app.page.getByRole('button', { name: /Chore time now/ });

// The demo has a chore time from 8:00 to 8:45, and the tests start at 8:00.
test('a chore time is one line with its count, and Today has it first', async ({ app, page }) => {
  await app.open('&choretime');
  await expect(now(app)).toContainText('0 of 3 done');
  await expect(page.locator('.month .chip.has-list').first()).toContainText('Chore time');
  // Another day has no count.
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(page.locator('.week .chip.has-list').first()).toContainText('0 of 3 done');
  await expect(page.locator('.week .chip.has-list').nth(1)).not.toContainText('done');
});

test('the wall shows Tasks by itself in a chore time, and goes back there. A phone does not move', async ({ app }) => {
  await app.open('&choretime');
  await wait(app, 1.2);
  await expect(rail(app, 'Tasks')).toHaveAttribute('aria-pressed', String(app.isWall));
  if (!app.isWall) return;
  // The wall shows the board.
  await expect(app.page.getByText('Chore time until 8:45 AM')).toBeVisible();
  await rail(app, 'Calendar').click();
  await wait(app, 1.2);
  await expect(rail(app, 'Calendar')).toHaveAttribute('aria-pressed', 'true');
  await wait(app, 2);
  await expect(rail(app, 'Tasks')).toHaveAttribute('aria-pressed', 'true');
  // After the end, the wall goes back to the calendar by the normal rule.
  await wait(app, 45);
  await expect(now(app)).toHaveCount(0);
  await wait(app, 3.2);
  await expect(rail(app, 'Calendar')).toHaveAttribute('aria-pressed', 'true');
});

test('the wall waits while a window is open', async ({ app }) => {
  if (!app.isWall) return;
  await app.open('&choretime');
  await app.page.getByRole('button', { name: 'Settings', exact: true }).click();
  await wait(app, 2);
  await expect(rail(app, 'Calendar')).toHaveAttribute('aria-pressed', 'true');
});

test('a new chore time has a short form, and its card opens Tasks', async ({ app }) => {
  await app.open();
  await app.page.getByRole('button', { name: '+ Add', exact: true }).filter({ visible: true }).first().click();
  await app.sheet().getByRole('button', { name: 'Chore time' }).click();
  await expect(app.sheet().getByRole('heading', { name: 'New chore time' })).toBeVisible();
  for (const gone of ['All day', 'Location']) await expect(app.sheet().getByText(gone, { exact: true })).toHaveCount(0);
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toHaveCount(0);
  const line = app.page.locator('.today-part .chip.has-list, .tasks-line.now').first();
  await expect(line).toContainText('Chore time');
  await line.click();
  if (await app.sheet().count()) {
    await expect(app.sheet().getByText(/of 3 done/)).toBeVisible();
    await app.sheet().getByRole('button', { name: 'Open tasks' }).click();
  }
  await expect(rail(app, 'Tasks')).toHaveAttribute('aria-pressed', 'true');
});

test('without the mark, the wall stays on the calendar', async ({ app }) => {
  await app.open();
  await wait(app, 4);
  await expect(rail(app, 'Calendar')).toHaveAttribute('aria-pressed', 'true');
});

const board = (app: App) => app.page.locator('.chore-board');
const column = (app: App, name: string) => board(app).getByRole('group', { name });

test('the board has a column for each person with chores, adults too, and the tasks for each day wait under it', async ({ app, page }) => {
  await app.open('&choretime');
  await app.openList('Tasks');
  await expect(page.locator('.time-head')).toContainText('0 of 3 done');
  await expect(board(app).getByRole('group')).toHaveCount(2);
  await expect(column(app, 'Alex')).toContainText('Empty the dishwasher');
  await expect(column(app, 'Sam')).toContainText('Vacuum the living room');
  // A task for each day is not in a column.
  await expect(board(app).getByText('Feed the cat')).toHaveCount(0);
  await expect(page.getByText('Feed the cat')).toHaveCount(0);
  await page.getByRole('button', { name: /Also today \(6\)/ }).click();
  await expect(page.getByText('Feed the cat')).toBeVisible();

  await column(app, 'Sam').getByRole('checkbox', { name: /Vacuum/ }).click();
  await expect(column(app, 'Sam')).toContainText('All done');
  await expect(page.locator('.time-head')).toContainText('1 of 3 done');
  // A phone shows Today only with the calendar.
  if (app.isWall) await expect(now(app)).toContainText('1 of 3 done');
});

test('an extra chore is added in a column, for today only', async ({ app, page }) => {
  await app.open('&choretime');
  await app.openList('Tasks');
  await column(app, 'Alex').getByRole('button', { name: '+ Add' }).click();
  await page.getByLabel('Extra chore for today').fill('Clean the car');
  await column(app, 'Alex').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(column(app, 'Alex').getByRole('checkbox', { name: /Clean the car/ })).toBeVisible();
  await expect(page.locator('.time-head')).toContainText('0 of 4 done');
  // The next day it is not on the board. It waits with the tasks of the day, as a one-time task that is late.
  await page.clock.fastForward(24 * 60 * MINUTE);
  await page.clock.runFor(6000);
  await expect(board(app).getByText('Clean the car')).toHaveCount(0);
  await expect(board(app).getByText('Overdue')).toHaveCount(0);
  await page.getByRole('button', { name: /Also today/ }).click();
  await expect(page.getByRole('checkbox', { name: /Clean the car/ })).toBeVisible();
});

test('on a day with no chore time, the chores for it do not show, and Tasks says when the next one is', async ({ app, page }) => {
  await app.open();
  await app.openList('Tasks');
  const tasks = page.getByRole('region', { name: 'Tasks' });
  await expect(tasks.getByText('Feed the cat')).toBeVisible();
  await expect(tasks.getByText('Empty the dishwasher')).toHaveCount(0);
  await expect(tasks.getByText('No chore time in the next 7 days. Add one on the calendar.')).toBeVisible();
  await tasks.getByRole('button', { name: '+ Add task' }).click();
  await app.sheet().getByRole('button', { name: 'At chore time' }).click();
  await expect(app.sheet().getByRole('group', { name: 'Part of the day' })).toHaveCount(0);
  await expect(app.sheet().getByText(/No chore time in the next 7 days/)).toBeVisible();
});

test('after the chore time, its chores are in the normal list under their own title, and can still be marked', async ({ app, page }) => {
  await app.open('&choretime');
  await app.openList('Tasks');
  await page.clock.fastForward(50 * MINUTE);
  await page.clock.runFor(6000);
  await expect(board(app)).toHaveCount(0);
  const alex = page.getByRole('region', { name: 'Tasks' }).getByRole('group', { name: 'Alex' });
  await expect(alex.getByRole('heading', { name: 'Chore time, 8 – 8:45 AM' })).toBeVisible();
  await alex.getByRole('checkbox', { name: /Tidy your room/ }).click();
  await expect(alex.getByRole('checkbox', { name: /Tidy your room/ })).toBeChecked();
});
