import { expect, test } from './app';

test('shows what is left today', async ({ app, page }) => {
  await app.open();
  const today = page.locator('.sidebar .cards');
  await expect(today.getByRole('button')).toHaveCount(6);
  await page.clock.setSystemTime(new Date('2027-01-13T14:00:00-08:00'));
  await page.clock.runFor(6000);
  await expect(today).not.toContainText('Dentist');
  await expect(today).toContainText('Movie night');
});

test('adds, changes and deletes an event', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Swim test');
  await app.sheet().getByRole('button', { name: 'School' }).click();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toBeHidden();

  await page.locator('.sidebar').getByRole('button', { name: /Swim test/ }).click();
  await expect(app.sheet()).toContainText('School');
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await app.sheet().getByLabel('Title').fill('Swim meet');
  await app.sheet().getByRole('button', { name: 'Save' }).click();

  await page.locator('.sidebar').getByRole('button', { name: /Swim meet/ }).click();
  await app.sheet().getByRole('button', { name: 'Delete' }).click();
  await app.sheet().getByRole('button', { name: 'Yes, delete it' }).click();
  await expect(app.sheet()).toBeHidden();
  await expect(page.getByText(/Swim (test|meet)/)).toHaveCount(0);
});

test('deletes one date of a weekly event and keeps the others', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const practice = page.locator('.week').getByRole('button', { name: /Soccer practice/ });
  await practice.click();
  await expect(app.sheet()).toContainText('Repeats');
  await app.sheet().getByRole('button', { name: 'Delete' }).click();
  await app.sheet().getByRole('button', { name: 'Delete just this one' }).click();
  await expect(practice).toHaveCount(0);
  await page.getByRole('button', { name: 'Next week', exact: true }).click();
  await expect(practice).toHaveCount(1);
});

test('adds a grocery, and crosses it off in the store', async ({ app, page }) => {
  await app.open();
  await app.openList('Groceries');
  await page.getByLabel('Add an item').fill('Olive oil');
  await page.getByRole('region', { name: 'Groceries' }).getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Start now' }).click();
  const oil = page.getByRole('checkbox', { name: 'Olive oil' });
  await oil.click();
  await expect(oil).toBeChecked();
  await page.getByRole('button', { name: 'End run' }).click();
  await expect(page.getByText('Olive oil')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Milk', exact: true })).toBeVisible();
});

test('finishes a daily chore, which comes back the next day', async ({ app, page }) => {
  await app.open();
  await app.openList('Tasks');
  const cat = page.getByRole('checkbox', { name: /Feed the cat/ });
  await cat.click();
  await expect(cat).toBeChecked();
  await page.clock.setSystemTime(new Date('2027-01-14T00:01:00-08:00'));
  await page.clock.runFor(6000);
  await expect(cat).not.toBeChecked();
});

test('writes a note', async ({ app, page }) => {
  await app.open();
  await app.openList('Notes');
  await page.getByRole('button', { name: /Add note/ }).click();
  await app.sheet().getByRole('textbox').fill('Filter size: 20 x 25');
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Filter size: 20 x 25')).toBeVisible();
});

test('fits the screen with no sideways scroll', async ({ app, page }) => {
  await app.open();
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await extra()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  expect(await extra()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: '+ Add' }).click();
  expect(await extra()).toBeLessThanOrEqual(0);
});

test('moves by one week and one month, and comes back to today', async ({ app, page }) => {
  await app.open();
  const title = page.getByRole('heading', { level: 1 });
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(title).toHaveText('December 2026');
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(title).toHaveText('Jan 13 – 19, 2027');
  await page.getByRole('button', { name: 'Next week', exact: true }).click();
  await expect(title).toHaveText('Jan 20 – 26, 2027');
  await page.getByRole('button', { name: 'Previous week' }).click();
  await page.getByRole('button', { name: 'Previous week' }).click();
  await expect(title).toHaveText('Jan 6 – 12, 2027');
});

test('the clock changes with the minute, and not before', async ({ app, page }) => {
  if (!app.isWall) return;
  await app.open();
  const clock = page.locator('.clock');
  await expect(clock).toHaveText('8:00 AM');
  await page.clock.runFor(55_000);
  await expect(clock).toHaveText('8:00 AM');
  await page.clock.runFor(6000);
  await expect(clock).toHaveText('8:01 AM');
});
