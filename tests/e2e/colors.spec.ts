import { expect, test, type App } from './app';

const fillOf = (app: App, title: RegExp) =>
  app.page.locator('.sidebar').getByRole('button', { name: title }).evaluate((el) => {
    const { backgroundImage, backgroundColor } = getComputedStyle(el);
    return { bands: new Set(backgroundImage.match(/rgb\([^)]*\)/g)).size, color: backgroundColor };
  });
const tokenOf = (app: App, name: string) =>
  app.page.evaluate((token) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.background = `var(${token})`;
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, name);

test('the color of an event says whose it is, with one band for each person', async ({ app }) => {
  await app.open();
  // Nobody chosen: the whole family.
  expect(await fillOf(app, /Movie night/)).toEqual({ bands: 0, color: await tokenOf(app, '--cat-none') });
  // Sam and Alex, who have blue and green.
  expect((await fillOf(app, /Dentist/)).bands).toBe(2);
});

test('a new event for one person has the color of that person, and no screen names a category', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: '+ Add' }).click();
  await app.sheet().getByLabel('Title').fill('Swim test');
  await expect(app.sheet()).not.toContainText(/categor/i);
  await app.sheet().getByRole('button', { name: 'Alex' }).click();
  await app.sheet().getByRole('button', { name: 'Save' }).click();
  await expect(app.sheet()).toBeHidden();
  expect(await fillOf(app, /Swim test/)).toEqual({ bands: 0, color: await tokenOf(app, '--cat-10') });

  await page.locator('.sidebar').getByRole('button', { name: /Dentist/ }).click();
  await expect(app.sheet()).not.toContainText(/categor/i);
  await app.sheet().getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(app.sheet()).not.toContainText(/categor/i);
  await expect(app.sheet().getByRole('button', { name: 'Save' })).toHaveCount(0);
});

test('an event that is over keeps its bands', async ({ app, page }) => {
  // A month cell on a phone has dots, not events.
  if (!app.isWall) return;
  await app.open();
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await page.clock.setSystemTime(new Date('2027-01-13T23:00:00-08:00'));
  await page.clock.runFor(61_000);
  const dentist = page.locator('.month .chip.past', { hasText: 'Dentist' }).first();
  expect(await dentist.evaluate((el) => getComputedStyle(el).backgroundImage.split('linear-gradient').length - 1)).toBe(2);
});
