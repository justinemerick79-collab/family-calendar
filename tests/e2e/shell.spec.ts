import { expect, test } from './app';

const nav = 'Sections';

test('the navigation opens a large list next to today, and the calendar again', async ({ app, page }) => {
  await app.open();
  const rail = page.getByRole('navigation', { name: nav });
  await rail.getByRole('button', { name: 'Chores' }).click();
  await expect(page.getByRole('checkbox', { name: /Feed the cat/ })).toHaveCount(1);
  await expect(page.locator('.month')).toBeHidden();
  if (app.isWall) await expect(page.locator('.sidebar').getByText('Dentist')).toBeVisible();
  await rail.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.locator('.month')).toBeVisible();
});

test('the wall goes back to the calendar by itself, but never while someone writes', async ({ app, page }) => {
  await app.open();
  if (!app.isWall) return;
  await page.getByRole('navigation', { name: nav }).getByRole('button', { name: 'Notes' }).click();
  await page.getByRole('button', { name: /Add note/ }).click();
  await app.sheet().getByRole('textbox').fill('Half a note');
  await page.clock.runFor(7 * 60_000);
  await expect(app.sheet().getByRole('textbox')).toHaveValue('Half a note');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.clock.runFor(4 * 60_000);
  await expect(page.locator('.month')).toBeVisible();
});

test('an event of several days is one bar, with its name once in each week', async ({ app, page }) => {
  await app.open();
  if (!app.isWall) return;
  const bar = page.locator('.month .chip').filter({ hasText: 'Grandma visits' });
  await expect(bar).toHaveCount(4);
  await expect(bar.locator('.line')).toHaveCount(2);
});

test('what is over looks different from what is next', async ({ app, page }) => {
  await app.open();
  await page.clock.setSystemTime(new Date('2027-01-13T11:00:00-08:00'));
  await page.clock.runFor(6000);
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(page.locator('.week .chip.past')).toHaveText([/Dentist/]);
  await expect(page.locator('.week .chip').filter({ hasText: 'Lunch with Sam' })).not.toHaveClass(/past/);
});

test('no part of a phone form is under the bottom bar', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: '+ Add' }).click();
  const top = await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight - 20)?.closest('.rail'));
  expect(top).toBeNull();
});

test('a busy day in the week of a laptop scrolls, and no card is cut', async ({ app, page }) => {
  if (!app.isWall) return;
  await page.setViewportSize({ width: 1280, height: 720 });
  await app.open();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const chips = page.locator('.week .chip');
  await expect(chips.filter({ hasText: 'Dentist' })).toBeVisible();
  expect(await chips.evaluateAll((all) => all.filter((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1).length)).toBe(0);
});
