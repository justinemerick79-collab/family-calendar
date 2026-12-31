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
  await expect(now(app)).toContainText('0 of 6 done');
  await expect(page.locator('.month .chip.has-list').first()).toContainText('Chore time');
  // Another day has no count.
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(page.locator('.week .chip.has-list').first()).toContainText('0 of 6 done');
  await expect(page.locator('.week .chip.has-list').nth(1)).not.toContainText('done');
});

test('the wall shows Tasks by itself in a chore time, and goes back there. A phone does not move', async ({ app }) => {
  await app.open('&choretime');
  await wait(app, 1.2);
  await expect(rail(app, 'Tasks')).toHaveAttribute('aria-pressed', String(app.isWall));
  if (!app.isWall) return;
  // A chore for the evening is open to mark now.
  await expect(app.page.getByText('Later today')).toHaveCount(0);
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
    await expect(app.sheet().getByText(/of 6 done/)).toBeVisible();
    await app.sheet().getByRole('button', { name: 'Open tasks' }).click();
  }
  await expect(rail(app, 'Tasks')).toHaveAttribute('aria-pressed', 'true');
});

test('without the mark, the wall stays on the calendar', async ({ app }) => {
  await app.open();
  await wait(app, 4);
  await expect(rail(app, 'Calendar')).toHaveAttribute('aria-pressed', 'true');
});
