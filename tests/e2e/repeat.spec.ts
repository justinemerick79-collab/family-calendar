import { expect, test, type App } from './app';

// The demo day is Wednesday, January 13, 2027.
const group = (app: App, name: string) => app.sheet().getByRole('group', { name, exact: true });
const choose = (app: App, where: string, name: string) => group(app, where).getByRole('button', { name, exact: true }).click();
const says = (app: App) => expect(group(app, 'Repeats end'));
async function start(app: App, title: string) {
  await app.open();
  await app.page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill(title);
}
const save = async (app: App) => {
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toHaveCount(0);
};

test('an event every other week, and the same one every week', async ({ app, page }) => {
  await start(app, 'Piano');
  await choose(app, 'Repeats', 'Every 2 weeks');
  await says(app).toContainText('Every 2 weeks on Wednesday.');
  await save(app);
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  const count = async (day: string) => Number(/(\d+) event/.exec((await app.day(day).first().getAttribute('aria-label'))!)![1]);
  // Wait for the saved event: February 3 has the same events, but not the new one.
  await expect.poll(() => count('January 27')).toBe(await count('February 3') + 1);
  const before = [await count('January 20'), await count('January 27')];

  await app.day('January 27').first().click();
  await app.sheet().getByRole('button', { name: /Piano/ }).click();
  await expect(app.sheet()).toContainText('Repeats every 2 weeks on Wednesday');
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await app.sheet().getByRole('button', { name: 'Whole series' }).click();
  await expect(app.sheet()).not.toContainText('past ones too');
  await choose(app, 'Repeats', 'Weekly');
  await expect(app.sheet()).toContainText('past ones too');
  await save(app);
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await expect.poll(async () => [await count('January 20'), await count('January 27')]).toEqual([before[0]! + 1, before[1]!]);
});

test('a pattern of its own: days, a place in the month, and an end', async ({ app, page }) => {
  await start(app, 'Swimming');
  await choose(app, 'Repeats', 'Custom');
  await choose(app, 'On', 'Friday');
  await choose(app, 'Every', 'More weeks');
  await says(app).toContainText('Every 2 weeks on Wednesday and Friday.');
  // Without Wednesday, the first date is the Friday.
  await choose(app, 'On', 'Wednesday');
  await says(app).toContainText('Every 2 weeks on Friday.');
  const first = group(app, 'Starts');
  if (app.isWall) await expect(first).toContainText('Jan 15');
  else await expect(first.getByLabel('Start date')).toHaveValue('2027-01-15');
  // One day always stays.
  await choose(app, 'On', 'Friday');
  await says(app).toContainText('on Friday.');

  await choose(app, 'Every', 'months');
  await choose(app, 'On', 'Third Friday');
  await choose(app, 'Repeats end', 'After some times');
  await choose(app, 'Repeats end', 'Fewer times');
  await says(app).toContainText('Every 2 months on the third Friday, 9 times.');
  await choose(app, 'Repeats end', 'On a date');
  await says(app).toContainText('until April 15, 2027');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await save(app);
});

test('a series can end before the date that was tapped', async ({ app, page }) => {
  await app.open();
  await app.day('January 19').first().click();
  await app.sheet().getByRole('button', { name: /Soccer practice/ }).click();
  await app.sheet().getByRole('button', { name: 'Edit' }).click();
  await app.sheet().getByRole('button', { name: 'Whole series' }).click();
  await choose(app, 'Repeats end', 'On a date');
  if (app.isWall) {
    await app.sheet().getByRole('button', { name: /^Last date/ }).click();
    for (let n = 0; n < 2; n++) await app.sheet().getByRole('button', { name: 'Previous month' }).click();
    await app.sheet().getByRole('button', { name: 'January 5', exact: true }).click();
  } else await app.sheet().getByLabel('Last date').fill('2027-01-05');
  await says(app).toContainText('Every week on Tuesday, until January 5, 2027.');
  await save(app);
  await app.day('January 19').first().click();
  await expect(app.sheet()).not.toContainText('Soccer practice');
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await app.day('January 5').first().click();
  await expect(app.sheet()).toContainText('Soccer practice');
});
